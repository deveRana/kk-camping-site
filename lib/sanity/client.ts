import { createClient } from 'next-sanity';

// Read client (server-side). Uses a read token when available so the dataset can
// be set to PRIVATE in Sanity (otherwise bookings/payments are publicly readable).
const readToken = process.env.SANITY_API_READ_TOKEN || process.env.SANITY_API_WRITE_TOKEN;

export const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID!,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET!,
  apiVersion: '2024-01-01',
  token: readToken,
  useCdn: !readToken,
  // IMPORTANT: with a token, older API versions default to the 'raw' perspective, which
  // also returns unpublished DRAFT documents (duplicates on the live site). Only show published.
  perspective: 'published',
});

// Write client (server-side only, with token for mutations)
export const writeClient = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID!,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET!,
  apiVersion: '2024-01-01',
  token: process.env.SANITY_API_WRITE_TOKEN,
  useCdn: false,
});
