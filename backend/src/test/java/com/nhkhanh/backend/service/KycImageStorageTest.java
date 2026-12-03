package com.nhkhanh.backend.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class KycImageStorageTest {
    @TempDir
    Path temporaryDirectory;

    @Test
    void storesImagesOutsideThePublicWebRootAndLoadsThemByPrivateKey() throws Exception {
        KycImageStorage storage = new KycImageStorage(temporaryDirectory.toString());
        byte[] image = png(12, 8);
        var pair = storage.storePair(19, upload("front.png", "image/png", image),
                upload("back.png", "image/png", image));

        assertTrue(Files.exists(temporaryDirectory.resolve(pair.frontKey())));
        assertTrue(Files.exists(temporaryDirectory.resolve(pair.backKey())));
        assertArrayEquals(image, storage.load(pair.frontKey()).bytes());
        assertEquals("image/png", storage.load(pair.backKey()).mediaType().toString());
        storage.delete(pair);
        assertFalse(Files.exists(temporaryDirectory.resolve(pair.frontKey())));
        assertFalse(Files.exists(temporaryDirectory.resolve(pair.backKey())));
    }

    @Test
    void rejectsUnsupportedContentTypesAndOversizedDimensions() throws Exception {
        KycImageStorage storage = new KycImageStorage(temporaryDirectory.toString());
        assertThrows(IllegalArgumentException.class, () -> storage.storePair(1,
                upload("front.jpg", "image/jpeg", png(1, 1)),
                upload("back.png", "image/png", png(1, 1))));
        assertThrows(IllegalArgumentException.class, () -> storage.storePair(1,
                upload("front.png", "image/png", png(4001, 1)),
                upload("back.png", "image/png", png(1, 1))));
    }

    private MockMultipartFile upload(String name, String contentType, byte[] bytes) {
        return new MockMultipartFile(name, name, contentType, bytes);
    }

    private byte[] png(int width, int height) throws Exception {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ImageIO.write(image, "png", output);
        return output.toByteArray();
    }
}
