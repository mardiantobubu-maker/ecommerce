const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://nrunbiazgozefdxixxib.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ydW5iaWF6Z296ZWZkeGl4eGliIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjUwNDg1NCwiZXhwIjoyMDkyMDgwODU0fQ.jJXsXKC0WGUb-1h89gBQSDvJ-7ikf1t8-gAkFcAgbrs'
);

// Convert any slug to URL-safe hyphenated form
function toUrlSlug(str) {
  return str
    .toLowerCase()
    .replace(/[,\.\/\\]/g, '') // remove commas, dots, slashes
    .replace(/\s+/g, '-')      // spaces to hyphens
    .replace(/-+/g, '-')       // collapse multiple hyphens
    .replace(/^-|-$/g, '');    // trim leading/trailing hyphens
}

async function main() {
  const { data: blogs, error } = await supabase
    .from('blogs')
    .select('id, slug, title');

  if (error) {
    console.error('Error:', error);
    return;
  }

  for (const blog of blogs) {
    const urlSlug = toUrlSlug(blog.slug || blog.title);
    if (urlSlug !== blog.slug) {
      const { error: updateErr } = await supabase
        .from('blogs')
        .update({ slug: urlSlug })
        .eq('id', blog.id);
      console.log(`ID ${blog.id}: "${blog.slug}" => "${urlSlug}" ${updateErr ? '! ' + updateErr.message : 'OK'}`);
    } else {
      console.log(`ID ${blog.id}: slug OK ("${blog.slug}")`);
    }
  }

  console.log('\nDone! All blog slugs now URL-safe.');
}

main().catch(console.error);
