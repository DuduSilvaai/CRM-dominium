// Media utilities for compression, validation, and type detection

const VIDEO_EXTENSIONS = ['mp4', 'mov', 'avi', 'webm', 'mkv', 'wmv', 'm4v'];
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'];

const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB
const MAX_FILES = 20;

export const isVideo = (fileOrUrl: File | string): boolean => {
  if (typeof fileOrUrl === 'string') {
    const url = fileOrUrl.toLowerCase();
    return VIDEO_EXTENSIONS.some(ext => url.includes(`.${ext}`));
  }
  return fileOrUrl.type.startsWith('video/');
};

export const isImage = (fileOrUrl: File | string): boolean => {
  if (typeof fileOrUrl === 'string') {
    const url = fileOrUrl.toLowerCase();
    return IMAGE_EXTENSIONS.some(ext => url.includes(`.${ext}`));
  }
  return fileOrUrl.type.startsWith('image/');
};

export const getMediaType = (fileOrUrl: File | string): 'video' | 'image' | 'unknown' => {
  if (isVideo(fileOrUrl)) return 'video';
  if (isImage(fileOrUrl)) return 'image';
  return 'unknown';
};

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export const validateMediaFile = (file: File): ValidationResult => {
  const isVideoFile = isVideo(file);
  const isImageFile = isImage(file);
  
  if (!isVideoFile && !isImageFile) {
    return { valid: false, error: 'Tipo de arquivo não suportado' };
  }
  
  const maxSize = isVideoFile ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;
  const maxSizeLabel = isVideoFile ? '100MB' : '10MB';
  
  if (file.size > maxSize) {
    return { valid: false, error: `Arquivo muito grande. Máximo: ${maxSizeLabel}` };
  }
  
  return { valid: true };
};

export const validateMediaFiles = (
  newFiles: File[], 
  existingCount: number
): { validFiles: File[]; errors: string[] } => {
  const errors: string[] = [];
  const validFiles: File[] = [];
  
  const totalFiles = newFiles.length + existingCount;
  if (totalFiles > MAX_FILES) {
    errors.push(`Máximo de ${MAX_FILES} arquivos permitidos`);
    const allowedNew = MAX_FILES - existingCount;
    newFiles = newFiles.slice(0, Math.max(0, allowedNew));
  }
  
  for (const file of newFiles) {
    const result = validateMediaFile(file);
    if (result.valid) {
      validFiles.push(file);
    } else {
      errors.push(`${file.name}: ${result.error}`);
    }
  }
  
  return { validFiles, errors };
};

export const compressImage = async (
  file: File, 
  maxWidth = 1920, 
  maxHeight = 1920,
  quality = 0.8
): Promise<File> => {
  // Skip compression for non-images or small files
  if (!isImage(file) || file.size < 500 * 1024) {
    return file;
  }
  
  return new Promise((resolve, reject) => {
    const img = new Image();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    img.onload = () => {
      try {
        let { width, height } = img;
        
        // Calculate new dimensions maintaining aspect ratio
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        
        canvas.width = width;
        canvas.height = height;
        
        if (!ctx) {
          resolve(file);
          return;
        }
        
        ctx.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const compressedFile = new File([blob], file.name, {
                type: 'image/jpeg',
                lastModified: Date.now(),
              });
              // Only use compressed if it's actually smaller
              resolve(compressedFile.size < file.size ? compressedFile : file);
            } else {
              resolve(file);
            }
          },
          'image/jpeg',
          quality
        );
      } catch (error) {
        resolve(file);
      }
    };
    
    img.onerror = () => resolve(file);
    img.src = URL.createObjectURL(file);
  });
};

export const processMediaFile = async (file: File): Promise<File> => {
  if (isImage(file)) {
    return compressImage(file);
  }
  return file;
};

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
