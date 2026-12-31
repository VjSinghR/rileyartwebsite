CREATE TABLE collections (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE artworks (
  id TEXT PRIMARY KEY,
  collection_id TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  caption TEXT,
  r2_key TEXT NOT NULL,
  alt TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  featured INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (collection_id) REFERENCES collections(id)
);

CREATE TABLE inquiries (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  inquiry_type TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new'
);

CREATE INDEX idx_artworks_collection ON artworks(collection_id, sort_order);
CREATE INDEX idx_artworks_featured ON artworks(featured, sort_order);
CREATE INDEX idx_inquiries_created ON inquiries(created_at);
