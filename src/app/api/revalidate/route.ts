import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';

export async function POST(request: NextRequest) {
  try {
    const { path } = await request.json();

    if (path) {
      revalidatePath(path);
      if (path === '/seragamsekolah-details') {
        revalidateTag('products', { expire: 0 });
        revalidatePath('/seragamsekolah-details/[slug]', 'page');
      } else if (path === '/blogs') {
        revalidateTag('blogs', { expire: 0 });
        revalidatePath('/blogs/seragamsekolah');
        revalidatePath('/blogs/[slug]', 'page');
      }
      return NextResponse.json({ revalidated: true, now: Date.now() });
    }

    return NextResponse.json(
      { revalidated: false, message: 'Missing path to revalidate' },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { revalidated: false, message: err.message },
      { status: 500 }
    );
  }
}
