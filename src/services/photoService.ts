import { Platform } from "react-native";

import type { ImagePickerAsset } from "expo-image-picker";

import api from "@/config/api";

import { auth } from "@/config/firebase";

// ========================================
// Response Type
// ========================================

interface PhotoResponse {
  success: boolean;
  message: string;
  profileImage: string;
}

// ========================================
// Upload Profile Photo
// ========================================

export const uploadProfilePhoto = async (
  asset: ImagePickerAsset,
): Promise<PhotoResponse> => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please login first.");
  }

  // Maximum 5 MB

  const maxSize = 5 * 1024 * 1024;

  if (asset.fileSize && asset.fileSize > maxSize) {
    throw new Error("Please select an image smaller than 5 MB.");
  }

  const formData = new FormData();

  // Web Upload

  if (Platform.OS === "web") {
    const file =
      asset.file ?? (await fetch(asset.uri).then((res) => res.blob()));

    if (!file) {
      throw new Error("Unable to read selected image.");
    }

    if (file.size > maxSize) {
      throw new Error("Photo must be under 5 MB.");
    }

    formData.append("photo", file, asset.fileName || "profile.jpg");
  } else {
    // Android and iOS Upload

    const mimeType = asset.mimeType || "image/jpeg";

    const extension =
      mimeType === "image/png"
        ? "png"
        : mimeType === "image/webp"
          ? "webp"
          : "jpg";

    formData.append("photo", {
      uri: asset.uri,
      name: `profile.${extension}`,
      type: mimeType,
    } as unknown as Blob);
  }

  // Firebase Token

  const token = await user.getIdToken();

  const baseURL = api.defaults.baseURL;

  if (!baseURL) {
    throw new Error("Backend URL is missing.");
  }

  // Send Multipart Request

  const response = await fetch(`${baseURL}/auth/profile/photo`, {
    method: "POST",

    headers: {
      Authorization: `Bearer ${token}`,
    },

    body: formData,
  });

  const data: PhotoResponse = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Photo upload failed.");
  }

  return data;
};

// ========================================
// Remove Profile Photo
// ========================================

export const removeProfilePhoto = async (): Promise<PhotoResponse> => {
  const response = await api.delete<PhotoResponse>("/auth/profile/photo");

  if (!response.data.success) {
    throw new Error(response.data.message || "Unable to remove photo.");
  }

  return response.data;
};
