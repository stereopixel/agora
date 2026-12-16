# RustFS bootstrap: the `agora-art` bucket

Mounted at `/etc/rustfs/bootstrap` in the `rustfs` service (`compose.yml`, `compose.prod.yml`).
At every start the image's entrypoint creates the bucket if it is missing and applies:

- `public-access-block.json`: ACLs stay blocked; a public bucket policy is allowed.
- `policies/agora-art.json`: anyone may **read a file** (`s3:GetObject`). Nobody may list,
  upload or delete without the keys.

Art sets are uploaded by `just art-publish` (docs/deploy.md, "Painted art").
