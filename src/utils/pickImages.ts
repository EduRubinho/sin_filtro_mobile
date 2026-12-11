import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Elige imágenes de la galería o la cámara y las convierte a JPEG de hasta 1600 px (sin EXIF). */
export async function pickJpegImages(camera: boolean, limit: number): Promise<string[]> {
  if (limit < 1) return [];
  if (camera) {
    const permission = await Picker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Permite acceso a la cámara para tomar una foto.');
  }
  const result = camera
    ? await Picker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
    : await Picker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: limit > 1, selectionLimit: limit, quality: 1 });
  if (result.canceled) return [];
  const uris: string[] = [];
  for (const asset of result.assets.slice(0, limit)) {
    const context = ImageManipulator.manipulate(asset.uri);
    if (Math.max(asset.width, asset.height) > 1600) context.resize(asset.width >= asset.height ? { width: 1600 } : { height: 1600 });
    const rendered = await context.renderAsync();
    uris.push((await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri);
  }
  return uris;
}

/** Foto de perfil: recorte cuadrado del sistema y JPEG de hasta 1024 px. Devuelve null si se cancela. */
export async function pickAvatarImage(camera: boolean): Promise<string | null> {
  if (camera) {
    const permission = await Picker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Permite acceso a la cámara para tomar una foto.');
  }
  const options = { mediaTypes: ['images'] as Picker.MediaType[], allowsEditing: true, aspect: [1, 1] as [number, number], quality: 1 };
  const result = camera ? await Picker.launchCameraAsync(options) : await Picker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > 1024) context.resize(asset.width >= asset.height ? { width: 1024 } : { height: 1024 });
  const rendered = await context.renderAsync();
  return (await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 })).uri;
}

export const uploadKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
