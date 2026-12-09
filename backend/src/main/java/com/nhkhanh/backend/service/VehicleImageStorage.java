package com.nhkhanh.backend.service;

import com.nhkhanh.backend.exception.ResourceNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Component
@Slf4j
public class VehicleImageStorage {
    public static final String URL_PREFIX = "/api/v1/vehicles/images/";
    public static final String AVATAR_URL_PREFIX = "/api/v1/users/me/avatar/";
    private static final long MAX_IMAGE_BYTES = 8L * 1024 * 1024;
    private static final int MAX_IMAGE_DIMENSION = 4000;
    private static final Pattern IMAGE_KEY = Pattern.compile("[a-f0-9]{32}\\.(jpg|png)");

    private final Path root;

    public VehicleImageStorage(@Value("${app.storage.vehicle-image-directory}") String directory) {
        root = Path.of(directory).toAbsolutePath().normalize();
    }

    public String store(MultipartFile file) {
        return store(file, root, URL_PREFIX);
    }

    public String storeAvatar(MultipartFile file) {
        return store(file, root.resolve("avatars"), AVATAR_URL_PREFIX);
    }

    private String store(MultipartFile file, Path directory, String urlPrefix) {
        DecodedImage image = decode(file);
        String key = UUID.randomUUID().toString().replace("-", "") + "." + image.extension();
        Path target = directory.resolve(key);
        try {
            Files.createDirectories(directory);
            Files.createFile(target);
            try {
                if (!ImageIO.write(image.pixels(), image.extension(), target.toFile())) {
                    throw new IOException("Image encoder unavailable");
                }
            } catch (IOException | RuntimeException ex) {
                delete(target);
                throw ex;
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to store uploaded image", ex);
        }

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) delete(target);
            }
        });
        return urlPrefix + key;
    }

    void restoreBundledImage(String key, Resource source) throws IOException {
        if (key == null || !IMAGE_KEY.matcher(key).matches()) {
            throw new IllegalArgumentException("Invalid bundled vehicle image key");
        }
        Path target = root.resolve(key);
        if (Files.isRegularFile(target)) return;

        Files.createDirectories(root);
        Path temporary = Files.createTempFile(root, "bundled-vehicle-", ".tmp");
        try (var content = source.getInputStream()) {
            Files.copy(content, temporary, StandardCopyOption.REPLACE_EXISTING);
            try {
                Files.move(temporary, target);
            } catch (FileAlreadyExistsException ex) {
                if (!Files.isRegularFile(target)) throw ex;
            }
        } finally {
            Files.deleteIfExists(temporary);
        }
    }

    public ImageContent load(String key) {
        return load(key, root);
    }

    public ImageContent loadAvatar(String key) {
        return load(key, root.resolve("avatars"));
    }

    private ImageContent load(String key, Path directory) {
        if (!IMAGE_KEY.matcher(key).matches()) {
            throw new ResourceNotFoundException("Vehicle image not found");
        }
        MediaType type = key.endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG;
        try {
            return new ImageContent(Files.readAllBytes(directory.resolve(key)), type);
        } catch (IOException ex) {
            throw new ResourceNotFoundException("Vehicle image not found");
        }
    }

    public void deleteAfterCommit(String url) {
        deleteAfterCommit(url, root, URL_PREFIX);
    }

    public void deleteAvatarAfterCommit(String url) {
        deleteAfterCommit(url, root.resolve("avatars"), AVATAR_URL_PREFIX);
    }

    private void deleteAfterCommit(String url, Path directory, String urlPrefix) {
        if (url == null || !url.startsWith(urlPrefix)) return;
        String key = url.substring(urlPrefix.length());
        if (!IMAGE_KEY.matcher(key).matches()) return;

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                delete(directory.resolve(key));
            }
        });
    }

    private DecodedImage decode(MultipartFile file) {
        if (file.isEmpty() || file.getSize() > MAX_IMAGE_BYTES) {
            throw new IllegalArgumentException("Chọn ảnh JPG hoặc PNG có dung lượng tối đa 8 MB.");
        }
        try (var stream = file.getInputStream();
             var input = ImageIO.createImageInputStream(stream)) {
            if (input == null) throw invalidImage();
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw invalidImage();

            var reader = readers.next();
            try {
                reader.setInput(input, true, true);
                String extension = switch (reader.getFormatName().toLowerCase(Locale.ROOT)) {
                    case "jpeg" -> "jpg";
                    case "png" -> "png";
                    default -> throw invalidImage();
                };
                if (reader.getWidth(0) > MAX_IMAGE_DIMENSION || reader.getHeight(0) > MAX_IMAGE_DIMENSION) {
                    throw new IllegalArgumentException("Ảnh có chiều rộng hoặc chiều cao vượt quá 4000 pixel.");
                }
                BufferedImage pixels = reader.read(0);
                if (pixels == null) throw invalidImage();
                return new DecodedImage(pixels, extension);
            } finally {
                reader.dispose();
            }
        } catch (IOException ex) {
            throw invalidImage();
        }
    }

    private IllegalArgumentException invalidImage() {
        return new IllegalArgumentException("Tệp tải lên phải là ảnh JPG hoặc PNG hợp lệ.");
    }

    private void delete(Path file) {
        try {
            Files.deleteIfExists(file);
        } catch (IOException ex) {
            log.warn("Unable to remove stored vehicle image {}", file.getFileName(), ex);
        }
    }

    private record DecodedImage(BufferedImage pixels, String extension) {
    }

    public record ImageContent(byte[] bytes, MediaType mediaType) {
    }
}
