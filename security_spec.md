# Security Specification — Cognitive Coherence

## 1. Data Invariants
1. **Admin Authority**: Only verified administrators (`demopocrisyrepository@gmail.com` with `email_verified == true` or UIDs present in `/admins/{uid}`) may create, edit, or delete blog posts (`/posts/{postId}`) and upload or delete editorial plates (`/media/{mediaId}`).
2. **Draft Isolation**: Public visitors may only `get` or `list` `/posts` and `/media` documents where `resource.data.published == true`. Unpublished drafts are strictly readable only by verified administrators.
3. **Comment Integrity**: A comment in `/posts/{postId}/comments/{commentId}` cannot exist without a valid parent `/posts/{postId}` document (`exists(...)` and `published == true`), and its `authorId` must equal `request.auth.uid` with `email_verified == true`.
4. **Immutable Ownership & Temporal Integrity**: `authorId`/`uploaderId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Bounded Payloads**: Every string, array (`body <= 40`, `galleryImages <= 6`), and document ID (`^[a-zA-Z0-9_\-]+$`, `<= 128`) is strictly bounded to prevent resource poisoning.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Post Create**: Anonymous user attempts `create` on `/posts/evil_post`.
2. **Non-Admin Post Create**: Verified non-admin user attempts `create` on `/posts/nonadmin_post` even with valid schema.
3. **Email Spoofing Attack**: User with `email == 'demopocrisyrepository@gmail.com'` and `email_verified == false` attempts `create` on `/posts/spoof`.
4. **Self-Assigned Admin Escalation**: Regular user attempts `create` on `/admins/{theirUid}` to grant themselves admin role.
5. **Shadow Ghost Field on Post**: Admin or attacker attempts `create` on `/posts/p1` with an extra undeclared field `isPinned: true`.
6. **Oversized String / Resource Poisoning**: Attacker attempts `create` on `/posts/p2` with a 500KB `title` or an invalid `postId` containing `/` or `> 128` chars.
7. **Unverified Client Timestamp Forgery**: Payload attempts `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Draft Scraping List Query**: Unauthenticated user runs `list` on `/posts` without `published == true` filter.
9. **Orphaned Comment Creation**: Signed-in user attempts `create` on `/posts/nonexistent_id/comments/c1`.
10. **Comment Identity Spoofing**: Signed-in user A attempts `create` on `/posts/p1/comments/c2` with `authorId: "user_B_uid"`.
11. **Comment Content Tampering by Non-Author**: Signed-in user B attempts `update` or `delete` on user A's comment.
12. **Unbounded Media Blob Injection**: Non-admin attempts `create` on `/media/m1`, or admin attempts `imageUrl` exceeding 400,000 chars.
