import { AlbumImage } from './AlbumImage';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ActivityIndicator, Alert, FlatList, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useAuth } from '../../hooks/useAuth';
import { deletePhoto, editPhoto, getAlbum, uploadPhoto } from '../../services/albums';
import { ApiError } from '../../services/api';
import type { AlbumDetail } from '../../types/album';
import { AppHeader, Pill, SheetBody, pressedChip } from '../ui/AppHeader';
import { MemoriesIcon } from '../ui/Icons';
import { colors, shadow } from '../ui/theme';
interface Pending { key:string; uri:string; caption:string; status:'pending'|'uploading'|'failed'|'done'; progress:number; photoId?:string; error?:string }
export function AlbumScreen({activityId}:{activityId:string}) {
 const {session,expireSession}=useAuth();const token=session?.token??'';
 const [gridWidth,setGridWidth]=useState(0);
 const tileSize=Math.max(1,Math.floor((gridWidth-16)/3));
 const [detail,setDetail]=useState<AlbumDetail|null>(null);const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 const [queue,setQueue]=useState<Pending[]>([]);const [viewer,setViewer]=useState<number|null>(null);const [caption,setCaption]=useState('');
 const {width}=useWindowDimensions();const slide=width-36;
 const selected=viewer===null?null:detail?.photos[viewer]??null;
 const setSelected=(value:null)=>setViewer(value);
 /** Abre el carrusel en una foto; la descripción editable sigue a la foto visible. */
 const open=(index:number)=>{setViewer(index);setCaption(detail?.photos[index]?.caption??'');};
 const active=useRef(false);const locked=useRef(false);const abort=useRef<(()=>void)|null>(null);
 const fail=useCallback((e:unknown)=>{if(e instanceof ApiError&&e.code==='UNAUTHORIZED')expireSession();if(active.current){setError(e instanceof Error?e.message:'No se pudo completar la operación.');if(e instanceof ApiError&&['UNAUTHORIZED','FORBIDDEN','NOT_FOUND'].includes(e.code)){setDetail(null);setSelected(null);}}},[expireSession]);
 const load=useCallback(async(before?:string)=>{const data=await getAlbum(token,activityId,before);if(active.current)setDetail(old=>before&&old?{...data,photos:[...old.photos,...data.photos.filter(p=>!old.photos.some(v=>v.id===p.id))]}:data);},[token,activityId]);
 useFocusEffect(useCallback(()=>{active.current=true;setError('');setBusy(false);setQueue(old=>old.map(p=>p.status==='uploading'?{...p,status:'failed'}:p));void load().catch(e=>{setDetail(null);fail(e);});return()=>{active.current=false;abort.current?.();};},[load,fail]));
 async function run(action:()=>Promise<void>) {if(locked.current)return;locked.current=true;setBusy(true);setError('');try{await action();}catch(e){fail(e);}finally{locked.current=false;if(active.current)setBusy(false);}}
 async function pick(camera:boolean) {await run(async()=>{
  if(camera){const permission=await Picker.requestCameraPermissionsAsync();if(!permission.granted)throw new Error('Permite acceso a la cámara para tomar una foto.');}
  const result=camera?await Picker.launchCameraAsync({mediaTypes:['images'],quality:1}):await Picker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:true,selectionLimit:5,quality:1});
  if(result.canceled)return;
  const pending:Pending[]=[];
  for(const asset of result.assets.slice(0,5)) {
   const context=ImageManipulator.manipulate(asset.uri);
   if(Math.max(asset.width,asset.height)>1600)context.resize(asset.width>=asset.height?{width:1600}:{height:1600});
   const rendered=await context.renderAsync();const file=await rendered.saveAsync({format:SaveFormat.JPEG,compress:0.8});
   pending.push({key:`${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`,uri:file.uri,caption:'',status:'pending',progress:0});
  }
  if(active.current)setQueue(pending);
 });}
 function patch(key:string,values:Partial<Pending>){if(active.current)setQueue(old=>old.map(p=>p.key===key?{...p,...values}:p));}
 async function send(){await run(async()=>{
  for(const item of queue.filter(p=>p.status!=='done')) {
   if(!active.current)break;
   patch(item.key,{status:'uploading',error:undefined});
   try {
    let photoId=item.photoId;
    if(!photoId){const job=uploadPhoto(token,activityId,item.uri,item.key,n=>patch(item.key,{progress:n}));abort.current=job.abort;photoId=(await job.promise).id;patch(item.key,{photoId});}
    if(item.caption.trim())await editPhoto(token,photoId,item.caption);
    patch(item.key,{status:'done',progress:100});
   }catch(e){patch(item.key,{status:'failed',error:e instanceof Error?e.message:'Error de subida'});if(e instanceof ApiError&&e.code==='UNAUTHORIZED'){expireSession();break;}}
   finally{abort.current=null;}
  }
  if(active.current)await load();
 });}
 const own=selected?.uploadedBy===session?.user.id;
 const ready=queue.length===0||queue.every(p=>p.status==='done');
 const subtitle=detail?`${detail.album.visibility==='private'?'Álbum privado':'Álbum público'} · ${detail.album.photoCount} ${detail.album.photoCount===1?'foto':'fotos'}`:error?'No disponible':'Cargando álbum…';
 return <SafeAreaView style={s.screen} edges={['top','left','right']}>
  <AppHeader back={{label:selected?'Volver al álbum':'Volver',disabled:busy,onPress:selected?()=>setSelected(null):undefined}}
   icon={<MemoriesIcon color={colors.coral} filled size={22}/>} title={detail?.album.title??'Álbum'} subtitle={subtitle}
   action={detail?.album.canUpload&&!selected&&ready?{label:'Añadir fotos de la galería',disabled:busy,onPress:()=>{void pick(false);}}:undefined}/>
  <SheetBody><ScrollView removeClippedSubviews={false} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"
   refreshControl={selected?undefined:<RefreshControl refreshing={false} tintColor={colors.coral} onRefresh={()=>{void run(load);}}/>}>
  {error&&<View style={s.errorBox}><Text accessibilityRole="alert" style={s.error}>{error}</Text></View>}
  {!detail&&!error&&<View style={s.center}><ActivityIndicator color={colors.coral}/><Text style={s.note}>Cargando fotos…</Text></View>}
  {!detail&&error&&<Pill title="Reintentar" onPress={()=>{void run(load);}}/>}
  {detail&&(selected?<>
    <View style={s.viewerTop}>
     <View style={s.counter}><Text style={s.counterText}>{(viewer??0)+1} / {detail.photos.length}{detail.nextCursor?'+':''}</Text></View>
     <Text style={s.hint}>Desliza para ver las demás fotos.</Text>
    </View>
    <View style={s.viewer}>
     <FlatList horizontal pagingEnabled data={detail.photos} keyExtractor={photo=>photo.id} initialScrollIndex={viewer??0}
      getItemLayout={(_,index)=>({length:slide,offset:slide*index,index})} showsHorizontalScrollIndicator={false} windowSize={3} initialNumToRender={1} maxToRenderPerBatch={2}
      style={{width:slide}} scrollEnabled={!busy}
      onMomentumScrollEnd={event=>{const index=Math.round(event.nativeEvent.contentOffset.x/slide);if(index!==viewer)open(index);}}
      onEndReached={()=>{if(detail.nextCursor&&!busy)void run(()=>load(detail.nextCursor??undefined));}} onEndReachedThreshold={0.6}
      renderItem={({item})=><AlbumImage token={token} photoId={item.id} fit="contain" style={[s.full,{width:slide}]}/>}/>
    </View>
    <View style={s.card}>
     <Text style={s.cardLabel}>{own?'Tu foto':'Descripción'}</Text>
     <Text style={s.meta}>{new Date(selected.createdAt).toLocaleString('es-PE')} · {(selected.sizeBytes/1024).toFixed(0)} KB</Text>
     {own?<>
      <TextInput style={s.input} value={caption} onChangeText={setCaption} maxLength={500} multiline placeholder="Descripción opcional" placeholderTextColor={colors.muted} editable={!busy}/>
      <View style={s.row}>
       <Pill grow title="Guardar descripción" busy={busy} disabled={!detail.album.canUpload} onPress={()=>{void run(async()=>{await editPhoto(token,selected.id,caption);setDetail(old=>old&&{...old,photos:old.photos.map(p=>p.id===selected.id?{...p,caption}:p)});});}}/>
       <Pill title="Eliminar" variant="danger" disabled={busy} onPress={()=>Alert.alert('Eliminar foto','Se quitará del álbum y del almacenamiento.',[{text:'Cancelar',style:'cancel'},{text:'Eliminar',style:'destructive',onPress:()=>{void run(async()=>{await deletePhoto(token,selected.id);setSelected(null);await load();});}}])}/>
      </View>
     </>:<Text style={s.caption}>{selected.caption||'Sin descripción'}</Text>}
    </View>
   </>:<>
    {detail.album.canUpload?<View style={s.uploadCard}>
      <View style={s.uploadTop}>
       <View style={s.uploadIcon}><MemoriesIcon color={colors.coral} size={24}/></View>
       <View style={{flex:1}}><Text style={s.uploadTitle}>Comparte tus fotos</Text><Text style={s.note}>Tu asistencia está confirmada. Comparte hasta 5 fotos por selección.</Text></View>
      </View>
      {ready&&<View style={s.row}><Pill grow title="Galería" disabled={busy} onPress={()=>{void pick(false);}}/><Pill grow title="Tomar foto" variant="outline" disabled={busy} onPress={()=>{void pick(true);}}/></View>}
      {queue.map(item=><View key={item.key} style={s.pending}><Image source={{uri:item.uri}} style={s.preview}/><View style={s.pendingCopy}>
        <View style={[s.status,item.status==='done'&&s.statusDone,item.status==='failed'&&s.statusFailed]}><Text style={[s.statusText,item.status==='done'&&s.statusTextDone,item.status==='failed'&&s.statusTextFailed]}>{item.status==='done'?'Subida completada':item.status==='uploading'?`${item.progress}% · Procesando…`:item.status==='failed'?'No se completó':'Lista para subir'}</Text></View>
        {item.status==='uploading'&&<View style={s.progress}><View style={[s.progressFill,{width:`${item.progress}%`}]}/></View>}
        {item.status!=='done'&&<TextInput style={s.input} placeholder="Descripción opcional" placeholderTextColor={colors.muted} maxLength={500} value={item.caption} editable={!busy} onChangeText={value=>patch(item.key,{caption:value})}/>}
        {item.error&&<Text style={s.error}>{item.error}</Text>}
        {!busy&&item.status!=='done'&&<Pressable accessibilityRole="button" hitSlop={8} onPress={()=>setQueue(old=>old.filter(p=>p.key!==item.key))}><Text style={s.link}>Quitar de la selección</Text></Pressable>}
      </View></View>)}
      {queue.some(p=>p.status!=='done')&&<Pill title={busy?'Subiendo…':'Subir / reintentar pendientes'} busy={busy} onPress={()=>{void send();}}/>}
    </View>:<View style={s.infoCard}><Text style={s.note}>Puedes ver las fotos. Subir requiere asistencia validada durante el encuentro.</Text></View>}
    {detail.photos.length>0&&<Text style={s.sectionTitle}>{detail.album.photoCount} {detail.album.photoCount===1?'foto':'fotos'}</Text>}
    <View style={s.grid} onLayout={event=>setGridWidth(event.nativeEvent.layout.width)}>{gridWidth>0&&detail.photos.map((photo,index)=><Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={`Abrir foto ${index+1}`} style={({pressed})=>[s.tile,{width:tileSize,height:tileSize},pressed&&pressedChip]} onPress={()=>open(index)}><AlbumImage token={token} photoId={photo.id} style={{width:tileSize,height:tileSize}}/></Pressable>)}</View>
    {!detail.photos.length&&<View style={s.emptyCard}><View style={s.uploadIcon}><MemoriesIcon color={colors.coral} size={26}/></View><Text style={s.emptyTitle}>Aún no hay fotos</Text><Text style={s.note}>Aún no hay fotos en este álbum.</Text></View>}
    {detail.nextCursor&&<Pill title="Ver más fotos" busy={busy} onPress={()=>{void run(()=>load(detail.nextCursor??undefined));}}/>}
   </>)}
 </ScrollView></SheetBody></SafeAreaView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:colors.surface},content:{paddingHorizontal:18,paddingTop:12,paddingBottom:36,gap:14},
 center:{minHeight:220,alignItems:'center',justifyContent:'center',gap:10},
 note:{color:colors.muted,fontSize:14,lineHeight:20},errorBox:{borderRadius:14,padding:11,backgroundColor:'#FFF2EF'},error:{color:colors.danger,fontSize:13,lineHeight:19},
 row:{flexDirection:'row',gap:10},
 sectionTitle:{color:colors.text,fontSize:19,fontWeight:'800',letterSpacing:-0.3,marginLeft:2},
 uploadCard:{padding:14,borderRadius:22,backgroundColor:colors.surface,gap:12,...shadow},uploadTop:{flexDirection:'row',alignItems:'center',gap:12},
 uploadIcon:{width:48,height:48,borderRadius:24,backgroundColor:colors.softCoral,alignItems:'center',justifyContent:'center'},
 uploadTitle:{color:colors.text,fontSize:16,fontWeight:'900',marginBottom:2},
 infoCard:{padding:14,borderRadius:18,backgroundColor:'#FFF8F5',borderWidth:1.5,borderColor:colors.softCoral},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:8},tile:{borderRadius:16,overflow:'hidden',backgroundColor:colors.softGreen},
 emptyCard:{alignItems:'center',padding:24,borderRadius:24,backgroundColor:colors.surface,gap:6,...shadow},emptyTitle:{color:colors.text,fontSize:18,fontWeight:'900',marginTop:8},
 pending:{flexDirection:'row',gap:12,padding:10,borderRadius:18,backgroundColor:'#FFFDFB',borderWidth:1,borderColor:'#F1ECE6'},preview:{width:84,height:104,borderRadius:14},pendingCopy:{flex:1,gap:7},
 status:{alignSelf:'flex-start',paddingHorizontal:10,paddingVertical:4,borderRadius:10,backgroundColor:colors.softCoral},statusDone:{backgroundColor:'#E6F4EA'},statusFailed:{backgroundColor:'#FFF2EF'},
 statusText:{color:colors.coral,fontSize:12,fontWeight:'900'},statusTextDone:{color:'#2E7D4F'},statusTextFailed:{color:colors.danger},
 progress:{height:6,borderRadius:3,backgroundColor:colors.softCoral,overflow:'hidden'},progressFill:{height:6,backgroundColor:colors.coral},
 input:{borderWidth:1.5,borderColor:'#EFE7E0',borderRadius:16,paddingHorizontal:14,paddingVertical:12,color:colors.text,backgroundColor:'#FFFDFB',minHeight:48,fontSize:15},
 link:{color:colors.coral,fontWeight:'800'},
 viewerTop:{flexDirection:'row',alignItems:'center',gap:10},counter:{paddingHorizontal:12,paddingVertical:6,borderRadius:14,backgroundColor:colors.coral},counterText:{color:'#FFFFFF',fontWeight:'900',fontSize:13},hint:{flex:1,color:colors.muted,fontSize:13},
 viewer:{borderRadius:24,overflow:'hidden',backgroundColor:'#211A1E',...shadow},full:{height:400,backgroundColor:'#211A1E'},
 card:{padding:14,borderRadius:22,backgroundColor:colors.surface,gap:10,...shadow},cardLabel:{color:colors.coral,fontSize:11,fontWeight:'900',letterSpacing:0.6,textTransform:'uppercase'},
 meta:{color:colors.muted,fontSize:13,marginTop:-6},caption:{color:colors.text,fontSize:15,lineHeight:21},
});
