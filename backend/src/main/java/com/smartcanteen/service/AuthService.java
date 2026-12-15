package com.smartcanteen.service;

import com.smartcanteen.config.JwtUtil;
import com.smartcanteen.dto.Dtos.*;
import com.smartcanteen.entity.Admin;
import com.smartcanteen.entity.Student;
import com.smartcanteen.exception.BusinessException;
import com.smartcanteen.repository.AdminRepository;
import com.smartcanteen.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final StudentRepository studentRepository;
    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    @Value("${app.college.allowed-domains}")
    private String allowedDomainsRaw;

    public AuthResponse registerStudent(StudentRegisterRequest req) {
        String email = req.collegeEmail().trim().toLowerCase();
        validateCollegeEmail(email);

        if (studentRepository.existsByCollegeEmailIgnoreCase(email)) {
            throw new BusinessException("An account with this college email already exists.");
        }

        Student student = Student.builder()
                .fullName(req.fullName().trim())
                .collegeEmail(email)
                .passwordHash(passwordEncoder.encode(req.password()))
                .build();

        student = studentRepository.save(student);
        String token = jwtUtil.generateToken(student.getId(), student.getCollegeEmail(), "STUDENT");
        return new AuthResponse(token, "STUDENT", student.getId(), student.getFullName(), student.getCollegeEmail());
    }

    public AuthResponse loginStudent(StudentLoginRequest req) {
        String email = req.collegeEmail().trim().toLowerCase();
        validateCollegeEmail(email);

        Student student = studentRepository.findByCollegeEmailIgnoreCase(email)
                .orElseThrow(() -> new BusinessException("Invalid college email or password."));

        if (!passwordEncoder.matches(req.password(), student.getPasswordHash())) {
            throw new BusinessException("Invalid college email or password.");
        }

        String token = jwtUtil.generateToken(student.getId(), student.getCollegeEmail(), "STUDENT");
        return new AuthResponse(token, "STUDENT", student.getId(), student.getFullName(), student.getCollegeEmail());
    }

    public AuthResponse loginAdmin(AdminLoginRequest req) {
        Admin admin = adminRepository.findByUsername(req.username().trim())
                .orElseThrow(() -> new BusinessException("Invalid admin username or password."));

        if (!passwordEncoder.matches(req.password(), admin.getPasswordHash())) {
            throw new BusinessException("Invalid admin username or password.");
        }

        String token = jwtUtil.generateToken(admin.getId(), admin.getUsername(), "ADMIN");
        return new AuthResponse(token, "ADMIN", admin.getId(), admin.getFullName(), admin.getUsername());
    }

    private void validateCollegeEmail(String email) {
        List<String> domains = Arrays.stream(allowedDomainsRaw.split(","))
                .map(String::trim)
                .map(String::toLowerCase)
                .toList();

        boolean valid = domains.stream().anyMatch(email::endsWith);
        if (!valid) {
            throw new BusinessException("Only official college email IDs (" + allowedDomainsRaw + ") are permitted.");
        }
    }
}