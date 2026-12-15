import { supabase } from '@/lib/supabase';
import { observeOperation } from '@/lib/observability';
import type { TableRow } from '@/types/database';
import { sanitizeText } from '@/lib/validation';
import { API_LIMITS, mutationError, normalizeListLimit } from '@/lib/api';
import { isLocalMode, LOCAL_USER_ID } from '@/lib/data-mode';
import { deleteLocalCraft, getLocalCraft, listLocalCrafts, type LocalCraft } from '@/lib/local/crafts';
import { claimLocalOfficialItem } from '@/lib/local/economy';
import { getTrustedCraftImageUrl } from '@/lib/craftImages';

type ProfileRow = TableRow<'profiles'>;
type CraftPostRow = TableRow<'craft_posts'>;
type LikeRow = TableRow<'likes'>;
type CommentRow = TableRow<'comments'>;
type ListingClaimRow = TableRow<'listing_claims'>;
type EngagementRow = {
  craft_post_id: string;
  likes_count: number;
  comments_count: number;
};

export interface CraftFeedItem extends CraftPostRow {
  imageBlob?: Blob;
  pixelImageBlob?: Blob | null;
  author_name: string;
  author_animal_id: string;
  likes_count: number;
  comments_count: number;
  liked_by_me: boolean;
  claimed_by_me: boolean;
}

export interface CraftComment {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
  author_name: string;
}

export interface CraftPostDetail extends CraftFeedItem {
  comments: CraftComment[];
}

function buildProfileMap(profiles: ProfileRow[]) {
  return new Map(profiles.map((profile) => [profile.id, profile]));
}

function profileName(profile: ProfileRow | undefined): string {
  return profile?.display_name || profile?.username || 'Unknown user';
}

function profileAnimal(profile: ProfileRow | undefined): string {
  const raw = profile?.active_animal_id?.toLowerCase();
  if (raw?.startsWith('dog')) return 'dog';
  if (raw?.startsWith('rabbit')) return 'rabbit';
  if (raw?.startsWith('fox')) return 'fox';
  return 'cat';
}

function toLocalFeedItem(craft: LocalCraft): CraftFeedItem {
  return {
    id: craft.id,
    user_id: LOCAL_USER_ID,
    title: craft.title,
    description: craft.description,
    category: 'craft',
    image_url: null,
    pixel_image_url: null,
    imageBlob: craft.image,
    pixelImageBlob: craft.pixelImage,
    pixel_palette: craft.pixelPalette,
    pixel_grid: craft.pixelGrid,
    open_to_exchange: false,
    listing_category: 'custom',
    seed_cost: 0,
    listing_type: 'custom',
    reward_item_id: null,
    official_source: false,
    is_active: true,
    created_at: craft.createdAt,
    author_name: '',
    author_animal_id: 'cat',
    likes_count: 0,
    comments_count: 0,
    liked_by_me: false,
    claimed_by_me: true,
  };
}

function requireOnlineCrafts() {
  if (isLocalMode) throw new Error('This action requires Online Mode.');
}

function toDisplayPost(post: CraftPostRow): CraftPostRow {
  return {
    ...post,
    image_url: getTrustedCraftImageUrl(post.image_url, post.user_id, post.official_source),
    pixel_image_url: getTrustedCraftImageUrl(post.pixel_image_url, post.user_id, post.official_source),
  };
}

export async function listCraftPosts(currentUserId?: string, options?: { limit?: number }): Promise<CraftFeedItem[]> {
  const limit = normalizeListLimit(options?.limit, API_LIMITS.craftFeedDefault, API_LIMITS.craftFeedMax);
  if (isLocalMode) return (await listLocalCrafts(currentUserId)).map(toLocalFeedItem);
  const { data: posts, error: postsError } = await supabase
    .from('craft_posts')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (postsError) throw postsError;
  if (!posts?.length) return [];

  const authorIds = Array.from(new Set(posts.map((post) => post.user_id)));
  const postIds = posts.map((post) => post.id);

  const [profilesResult, engagementResult, likedResult, claimsResult] = await Promise.all([
    supabase.from('profiles').select('*').in('id', authorIds),
    supabase.rpc('get_craft_post_engagement', { p_post_ids: postIds }),
    currentUserId
      ? supabase.from('likes').select('craft_post_id').eq('user_id', currentUserId).in('craft_post_id', postIds)
      : Promise.resolve({ data: [] as Pick<LikeRow, 'craft_post_id'>[], error: null }),
    currentUserId
      ? supabase.from('listing_claims').select('listing_id').eq('user_id', currentUserId).in('listing_id', postIds)
      : Promise.resolve({ data: [] as Pick<ListingClaimRow, 'listing_id'>[], error: null }),
  ]);

  if (profilesResult.error) throw profilesResult.error;
  if (engagementResult.error) throw engagementResult.error;
  if (likedResult.error) throw likedResult.error;
  if (claimsResult.error) throw claimsResult.error;

  const profileMap = buildProfileMap(profilesResult.data ?? []);
  const engagementMap = new Map(
    ((engagementResult.data ?? []) as EngagementRow[]).map((row) => [row.craft_post_id, row])
  );
  const likedSet = new Set((likedResult.data ?? []).map((row) => row.craft_post_id));
  const claimSet = new Set((claimsResult.data ?? []).map((row) => row.listing_id));

  return posts.map((post) => ({
    ...toDisplayPost(post),
    author_name: profileName(profileMap.get(post.user_id)),
    author_animal_id: profileAnimal(profileMap.get(post.user_id)),
    likes_count: Number(engagementMap.get(post.id)?.likes_count ?? 0),
    comments_count: Number(engagementMap.get(post.id)?.comments_count ?? 0),
    liked_by_me: likedSet.has(post.id),
    claimed_by_me: claimSet.has(post.id),
  }));
}

export async function createCraftPost(input: {
  userId: string;
  title: string;
  description: string;
  category: string;
  imageUrl: string;
  pixelImageUrl?: string | null;
  pixelPalette?: Record<string, string> | null;
  pixelGrid?: string[] | null;
  listingCategory: string;
  seedCost: number;
  listingType: 'catalog' | 'custom';
  rewardItemId?: string | null;
}) {
  requireOnlineCrafts();
  const safeTitle = sanitizeText(input.title, 20);
  const safeDescription = input.description ? sanitizeText(input.description, 60) : '';

  const { data, error } = await supabase
    .from('craft_posts')
    .insert({
      user_id: input.userId,
      title: safeTitle,
      description: safeDescription,
      category: input.category,
      image_url: input.imageUrl,
      pixel_image_url: input.pixelImageUrl ?? null,
      pixel_palette: input.pixelPalette ?? null,
      pixel_grid: input.pixelGrid ?? null,
      listing_category: input.listingCategory,
      seed_cost: input.seedCost,
      listing_type: input.listingType,
      reward_item_id: input.rewardItemId ?? null,
      is_active: true,
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
}

export async function getCraftPostDetail(postId: string, currentUserId?: string): Promise<CraftPostDetail> {
  if (isLocalMode) {
    const craft = currentUserId === LOCAL_USER_ID ? await getLocalCraft(postId) : undefined;
    if (!craft) throw new Error('Craft not found.');
    return { ...toLocalFeedItem(craft), comments: [] };
  }
  const { data: post, error: postError } = await supabase.from('craft_posts').select('*').eq('id', postId).single();
  if (postError) throw postError;

  const [authorResult, likesCountResult, commentsCountResult, likedResult, commentsResult, claimsResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', post.user_id).maybeSingle(),
    supabase.from('likes').select('id', { count: 'exact', head: true }).eq('craft_post_id', postId),
    supabase.from('comments').select('id', { count: 'exact', head: true }).eq('craft_post_id', postId),
    currentUserId
      ? supabase.from('likes').select('id').eq('craft_post_id', postId).eq('user_id', currentUserId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from('comments')
      .select('*')
      .eq('craft_post_id', postId)
      .order('created_at', { ascending: true })
      .limit(API_LIMITS.commentsDefault),
    currentUserId
      ? supabase.from('listing_claims').select('id').eq('listing_id', postId).eq('user_id', currentUserId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (authorResult.error) throw authorResult.error;
  if (likesCountResult.error) throw likesCountResult.error;
  if (commentsCountResult.error) throw commentsCountResult.error;
  if (likedResult.error) throw likedResult.error;
  if (commentsResult.error) throw commentsResult.error;
  if (claimsResult.error) throw claimsResult.error;

  const commentRows = commentsResult.data ?? [];
  const commentAuthorIds = Array.from(new Set(commentRows.map((comment) => comment.user_id)));

  const { data: commentAuthors, error: commentAuthorsError } = commentAuthorIds.length
    ? await supabase.from('profiles').select('*').in('id', commentAuthorIds)
    : { data: [] as ProfileRow[], error: null };

  if (commentAuthorsError) throw commentAuthorsError;

  const commentProfileMap = buildProfileMap(commentAuthors ?? []);

  const comments: CraftComment[] = commentRows.map((comment: CommentRow) => ({
    id: comment.id,
    user_id: comment.user_id,
    body: comment.body,
    created_at: comment.created_at,
    author_name: profileName(commentProfileMap.get(comment.user_id)),
  }));

  return {
    ...toDisplayPost(post),
    author_name: profileName(authorResult.data ?? undefined),
    author_animal_id: profileAnimal(authorResult.data ?? undefined),
    likes_count: likesCountResult.count ?? 0,
    comments_count: commentsCountResult.count ?? 0,
    liked_by_me: Boolean(likedResult.data),
    claimed_by_me: Boolean(claimsResult.data),
    comments,
  };
}

export async function claimListingWithSeeds(listingId: string) {
  return observeOperation('claim.listing', isLocalMode ? 'local' : 'online', async () => {
    requireOnlineCrafts();
    const { error } = await supabase.rpc('claim_listing_with_seeds', { p_listing_id: listingId });
    if (error) {
      throw mutationError('Listing claim failed', error);
    }
  });
}

export async function claimOfficialInventoryItem(itemId: string) {
  return observeOperation('claim.official', isLocalMode ? 'local' : 'online', async () => {
    if (isLocalMode) return claimLocalOfficialItem(itemId);
    const { error } = await supabase.rpc('claim_official_inventory_item_v2', { p_item_id: itemId });
    if (error) {
      throw mutationError('Official claim failed', error);
    }
  });
}

export async function setPostLike(postId: string, userId: string, liked: boolean) {
  requireOnlineCrafts();
  if (liked) {
    const { error } = await supabase
      .from('likes')
      .upsert({ user_id: userId, craft_post_id: postId }, { onConflict: 'user_id,craft_post_id', ignoreDuplicates: true });
    if (error) throw error;
    return { liked: true };
  }

  const { error } = await supabase.from('likes').delete().eq('craft_post_id', postId).eq('user_id', userId);
  if (error) throw error;
  return { liked: false };
}

export async function toggleLike(postId: string, userId: string) {
  requireOnlineCrafts();
  const { data: existing, error: existingError } = await supabase
    .from('likes')
    .select('id')
    .eq('craft_post_id', postId)
    .eq('user_id', userId)
    .maybeSingle();

  if (existingError) throw existingError;

  if (existing?.id) {
    const { error } = await supabase.from('likes').delete().eq('id', existing.id);
    if (error) throw error;
    return { liked: false };
  }

  const { error } = await supabase.from('likes').insert({ user_id: userId, craft_post_id: postId });
  if (error) throw error;
  return { liked: true };
}

export async function addComment(postId: string, userId: string, body: string) {
  requireOnlineCrafts();
  const normalizedBody = body.trim();
  if (!normalizedBody) throw new Error('Comment cannot be empty.');

  const { error } = await supabase.from('comments').insert({ user_id: userId, craft_post_id: postId, body: normalizedBody });
  if (error) throw error;
}

export async function deleteCraftPost(postId: string, userId: string) {
  if (isLocalMode) {
    if (userId !== LOCAL_USER_ID) throw new Error('Craft not owned');
    return deleteLocalCraft(postId);
  }
  const { error } = await supabase.from('craft_posts').update({ is_active: false }).eq('id', postId).eq('user_id', userId);
  if (error) throw error;
}
