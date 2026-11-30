const fs = require("fs");
const { createClient } = require("@supabase/supabase-js");

const env = Object.fromEntries(
  fs
    .readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [
        l.slice(0, i).trim(),
        l.slice(i + 1).trim().replace(/^['"]|['"]$/g, ""),
      ];
    })
);

const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY
);

supabase
  .from("products")
  .update({ rating: 0, reviews: 0 })
  .gte("id", 0)
  .select("id, title, rating, reviews")
  .then(({ data, error }) => {
    if (error) {
      console.error("Error:", error.message);
      process.exit(1);
    }
    console.log("Reset products count:", data?.length);
  });
