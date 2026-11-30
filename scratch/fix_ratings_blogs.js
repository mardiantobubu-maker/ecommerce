// Script: fix product ratings and check blog slugs
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function main() {
  // 1. Products with 0 rating or 0 reviews
  const { data: zeroProducts, error: prodErr } = await supabase
    .from('products')
    .select('id, title, rating, reviews')
    .or('rating.eq.0,reviews.eq.0');

  if (prodErr) {
    console.error('Error fetching products:', prodErr);
  } else {
    console.log('\n=== Products with 0 rating or 0 reviews ===');
    if (!zeroProducts || zeroProducts.length === 0) {
      console.log('None - all products have rating/reviews set.');
    } else {
      zeroProducts.forEach(p => console.log(`ID: ${p.id} | "${p.title}" | rating=${p.rating} reviews=${p.reviews}`));

      // Fix each one
      for (const prod of zeroProducts) {
        const { data: testimonials } = await supabase
          .from('testimonials')
          .select('id, rating')
          .eq('product_id', prod.id);

        if (testimonials && testimonials.length > 0) {
          const avg = Number((testimonials.reduce((s, t) => s + Number(t.rating || 0), 0) / testimonials.length).toFixed(1));
          const count = testimonials.length;
          const { error } = await supabase.from('products').update({ rating: avg, reviews: count }).eq('id', prod.id);
          console.log(`Updated ID ${prod.id} from real testimonials: rating=${avg}, reviews=${count} ${error ? '❌ ' + error.message : '✅'}`);
        } else {
          const { error } = await supabase.from('products').update({ rating: 4.5, reviews: 2 }).eq('id', prod.id);
          console.log(`Updated ID ${prod.id} to default 4.5/2: ${error ? '❌ ' + error.message : '✅'}`);
        }
      }
    }
  }

  // 2. List blog slugs in DB
  const { data: blogs, error: blogErr } = await supabase
    .from('blogs')
    .select('id, slug, title')
    .order('created_at', { ascending: false })
    .limit(30);

  if (blogErr) {
    console.error('Error fetching blogs:', blogErr);
  } else {
    console.log('\n=== Blog Slugs in Database (last 30) ===');
    if (!blogs || blogs.length === 0) {
      console.log('No blogs found!');
    } else {
      blogs.forEach(b => console.log(`ID: ${b.id} | slug: "${b.slug}" | "${b.title}"`));
    }
  }
}

main().catch(console.error);
