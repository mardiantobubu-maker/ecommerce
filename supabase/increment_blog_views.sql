-- Run this in Supabase SQL Editor to create the atomic increment function
-- This prevents race conditions when multiple users view a blog simultaneously

CREATE OR REPLACE FUNCTION increment_blog_views(blog_id BIGINT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_views INTEGER;
BEGIN
  UPDATE blogs
  SET views = COALESCE(views, 0) + 1
  WHERE id = blog_id
  RETURNING views INTO new_views;
  
  RETURN new_views;
END;
$$;
