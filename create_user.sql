-- Enable pgcrypto for password hashing if not already enabled
create extension if not exists "pgcrypto";

-- Insert a new user into auth.users
-- REPLACE 'user@example.com' and 'password123' with your desired credentials.
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  last_sign_in_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
) VALUES (
  '00000000-0000-0000-0000-000000000000', -- Default instance_id
  uuid_generate_v4(),                     -- Generate a new UUID
  'authenticated',                        -- aud (audience)
  'authenticated',                        -- role
  'viewonly@example.com',                 -- CHANGE THIS: Email
  crypt('password123', gen_salt('bf')),   -- CHANGE THIS: Password (hashed)
  now(),                                  -- email_confirmed_at (auto-confirm)
  now(),                                  -- last_sign_in_at
  '{"provider": "email", "providers": ["email"]}', -- raw_app_meta_data
  '{}',                                   -- raw_user_meta_data
  now(),                                  -- created_at
  now(),                                  -- updated_at
  '',                                     -- confirmation_token
  '',                                     -- email_change
  '',                                     -- email_change_token_new
  ''                                      -- recovery_token
);
