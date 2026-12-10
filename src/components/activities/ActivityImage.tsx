import { useState } from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';
import { activityImageSource } from '../../services/activities';

const fallback = require('../../../assets/activity-volleyball.png');

/**
 * Imagen pública de presentación. Usa la imagen de respaldo para actividades antiguas sin fotos o si falla la carga.
 * Las rutas son inmutables, así que el caché nativo evita volver a descargarlas.
 */
export function ActivityImage({ path, style, onLoadEnd }: { path: string | null | undefined; style: StyleProp<ImageStyle>; onLoadEnd?: () => void }) {
  const [failed, setFailed] = useState(false);
  let source = fallback;
  if (path && !failed) { try { source = activityImageSource(path); } catch { /* sin URL configurada: respaldo */ } }
  return <Image source={source} style={style} resizeMode="cover" onError={() => setFailed(true)} onLoadEnd={onLoadEnd} accessibilityIgnoresInvertColors />;
}
