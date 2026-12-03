package com.nhkhanh.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Iterator;
import java.util.UUID;
import java.util.regex.Pattern;

@Component
public class KycImageStorage {
    private static final long MAX_IMAGE_BYTES = 8L * 1024 * 1024;
    private static final int MAX_IMAGE_DIMENSION = 4000;
    private static final Pattern IMAGE_KEY = Pattern.compile("[1-9][0-9]*-(front|back)-[a-f0-9]{32}\\.png");

    private final Path root;

    public KycImageStorage(@Value("${app.storage.kyc-directory:./data/kyc}") String directory) {
        this.root = Path.of(directory).toAbsolutePath().normalize();
    }

    public StoredPair storePair(long documentId, MultipartFile front, MultipartFile back) throws IOException {
        byte[] frontBytes = validate(front);
        byte[] backBytes = validate(back);
        String frontKey = imageKey(documentId, "front");
        String backKey = imageKey(documentId, "back");
        Files.createDirectories(root);
        Path frontPath = resolve(frontKey);
        Path backPath = resolve(backKey);
        try {
            Files.write(frontPath, frontBytes, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
            Files.write(backPath, backBytes, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
            return new StoredPair(frontKey, backKey);
        } catch (IOException ex) {
            deleteAfterFailure(frontPath, ex);
            deleteAfterFailure(backPath, ex);
            throw ex;
        }
    }

    public ImageContent load(String key) throws IOException {
        if (key == null || !IMAGE_KEY.matcher(key).matches()) {
            throw new IOException("Invalid KYC image key");
        }
        return new ImageContent(Files.readAllBytes(resolve(key)), MediaType.IMAGE_PNG);
    }

    public void delete(StoredPair pair) throws IOException {
        if (pair == null) return;
        Files.deleteIfExists(resolve(pair.frontKey()));
        Files.deleteIfExists(resolve(pair.backKey()));
    }

    private byte[] validate(MultipartFile image) throws IOException {
        if (image == null || image.isEmpty() || image.getSize() > MAX_IMAGE_BYTES
                || !MediaType.IMAGE_PNG_VALUE.equalsIgnoreCase(image.getContentType())) {
            throw new IllegalArgumentException("Upload PNG images up to 8 MB each.");
        }
        byte[] bytes = image.getBytes();
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            if (input == null) throw new IllegalArgumentException("The uploaded file is not a valid PNG image.");
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IllegalArgumentException("The uploaded file is not a valid PNG image.");
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                if (!"png".equalsIgnoreCase(reader.getFormatName())) {
                    throw new IllegalArgumentException("Only PNG images are supported.");
                }
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION
                        || (long) width * height > 16_000_000L) {
                    throw new IllegalArgumentException("The image dimensions exceed the supported limit.");
                }
                BufferedImage decoded = reader.read(0);
                if (decoded == null) throw new IllegalArgumentException("The uploaded file is not a valid PNG image.");
            } finally {
                reader.dispose();
            }
        }
        return bytes;
    }

    private String imageKey(long documentId, String side) {
        return documentId + "-" + side + "-" + UUID.randomUUID().toString().replace("-", "") + ".png";
    }

    private Path resolve(String key) throws IOException {
        if (key == null || !IMAGE_KEY.matcher(key).matches()) {
            throw new IOException("Invalid KYC image key");
        }
        Path path = root.resolve(key).normalize();
        if (!path.getParent().equals(root)) {
            throw new IOException("Invalid KYC image path");
        }
        return path;
    }

    private void deleteAfterFailure(Path path, IOException original) {
        try {
            Files.deleteIfExists(path);
        } catch (IOException cleanupError) {
            original.addSuppressed(cleanupError);
        }
    }

    public record StoredPair(String frontKey, String backKey) {
    }

    public record ImageContent(byte[] bytes, MediaType mediaType) {
    }
}
