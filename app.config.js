// app.json conserva la configuración base; la clave se incorpora al compilar Android.
module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  if (process.env.EAS_BUILD_PLATFORM === 'android' && !key) {
    throw new Error('Configura GOOGLE_MAPS_ANDROID_API_KEY en el entorno preview de Expo antes de compilar.');
  }
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      // R8 en SDK 58 debe conservar los constructores que Room/WorkManager crean por reflexión.
      // `extends` solo cubre subclases directas: WorkDatabase_Impl hereda de WorkDatabase,
      // no de RoomDatabase, por eso se declara explícitamente.
      ['expo-build-properties', {
        android: {
          extraProguardRules: [
            '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
            '-keep class * extends androidx.work.impl.WorkDatabase { <init>(); }',
            '-keep class androidx.work.impl.WorkDatabase_Impl { <init>(); }',
            '-keep class * extends androidx.work.InputMerger { <init>(); }',
            '-keep class * extends androidx.work.ListenableWorker { <init>(...); }',
          ].join('\n'),
        },
      }],
      ...(key ? [['react-native-maps', { androidGoogleMapsApiKey: key }]] : []),
    ],
  };
};
