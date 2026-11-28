import { supabase } from './supabase';

export async function uploadPropertyMedia(file: File, type: 'image' | 'video'): Promise<string | null> {
  const ext = file.name.split('.').pop();
  const fileName = `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `${type === 'image' ? 'images' : 'videos'}/${fileName}`;

  const { error } = await supabase.storage
    .from('property-images')
    .upload(path, file, { contentType: file.type });

  if (error) {
    console.error('Upload failed', error);
    return null;
  }

  const { data } = supabase.storage.from('property-images').getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadAvatar(file: File, userId: string): Promise<string | null> {
  const ext = file.name.split('.').pop();
  const path = `${userId}/${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, file, { contentType: file.type });

  if (error) {
    console.error('Avatar upload failed', error);
    return null;
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  return data.publicUrl;
}
