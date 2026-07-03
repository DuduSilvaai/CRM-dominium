import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Helper function to escape HTML special characters
function escapeHtml(text: string): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

serve(async (req) => {
  try {
    const url = new URL(req.url);
    const propertyId = url.searchParams.get('id');

    console.log('og-meta request for property:', propertyId);

    if (!propertyId) {
      console.log('No property ID provided');
      return new Response('Property ID is required', { 
        status: 400,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }

    // Create Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch property data
    const { data: property, error } = await supabase
      .from('empreendimentos')
      .select('title, description, media_urls, price, city, neighborhood, bedrooms, bathrooms, area')
      .eq('id', propertyId)
      .single();

    if (error || !property) {
      console.error('Error fetching property:', error);
      return new Response('Property not found', { 
        status: 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }

    console.log('Property found:', property.title);

    // Get the first image from media_urls - ensure it's a valid URL
    let imageUrl = 'https://gfprtphcdznlqqrkfltb.supabase.co/storage/v1/object/public/property-media/default-property.jpg';
    if (property.media_urls && Array.isArray(property.media_urls) && property.media_urls.length > 0) {
      const firstMedia = property.media_urls[0];
      // Only use if it looks like an image URL (not a video)
      if (firstMedia && typeof firstMedia === 'string' && !firstMedia.includes('.mp4') && !firstMedia.includes('.webm')) {
        imageUrl = firstMedia;
      } else if (property.media_urls.length > 1) {
        // Try to find an image in the array
        const imageMedia = property.media_urls.find((m: string) => 
          m && typeof m === 'string' && !m.includes('.mp4') && !m.includes('.webm')
        );
        if (imageMedia) {
          imageUrl = imageMedia;
        }
      }
    }

    console.log('Using image URL:', imageUrl);

    // Format price with "A partir de" prefix
    const formattedPrice = property.price 
      ? `A partir de ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(property.price)}`
      : '';

    // Build description
    const features: string[] = [];
    if (property.bedrooms) features.push(`${property.bedrooms} quartos`);
    if (property.bathrooms) features.push(`${property.bathrooms} banheiros`);
    if (property.area) features.push(`${property.area}m2`);
    
    const location = [property.neighborhood, property.city].filter(Boolean).join(', ');
    
    let ogDescription = '';
    if (features.length > 0) {
      ogDescription = features.join(' | ');
      if (location) ogDescription += ` | ${location}`;
      if (formattedPrice) ogDescription += ` | ${formattedPrice}`;
    } else if (property.description) {
      ogDescription = property.description;
    }

    // Truncate description to 160 characters
    if (ogDescription.length > 160) {
      ogDescription = ogDescription.substring(0, 157) + '...';
    }

    const ogTitle = property.title || 'Imovel disponivel';
    const siteUrl = 'https://gfprtphcdznlqqrkfltb.lovableproject.com';
    const propertyUrl = `${siteUrl}/imovel/${propertyId}`;

    // Escape values for safe HTML insertion
    const safeTitle = escapeHtml(ogTitle);
    const safeDescription = escapeHtml(ogDescription);

    // Generate HTML with Open Graph meta tags
    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${safeTitle} | Dominium</title>
<meta property="og:type" content="website">
<meta property="og:url" content="${propertyUrl}">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:image" content="${imageUrl}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:site_name" content="Dominium">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:url" content="${propertyUrl}">
<meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDescription}">
<meta name="twitter:image" content="${imageUrl}">
<meta http-equiv="refresh" content="0;url=${propertyUrl}">
<link rel="canonical" href="${propertyUrl}">
</head>
<body>
<p>Redirecionando para <a href="${propertyUrl}">${safeTitle}</a>...</p>
</body>
</html>`;

    console.log('Returning HTML response');

    return new Response(html, {
      status: 200,
      headers: { 
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600'
      },
    });

  } catch (error) {
    console.error('Error in og-meta function:', error);
    return new Response('Internal server error', { 
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
});
