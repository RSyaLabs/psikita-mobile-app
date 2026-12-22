import type { PostDto } from "@/api/community.service";

export function postAuthor(post: Pick<PostDto, "authorName" | "isAnonymous">) {
  return post.isAnonymous ? "Anonim" : post.authorName?.trim() || "Anonim";
}
