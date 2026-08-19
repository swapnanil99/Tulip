export function setSeo(input: { title: string; description: string; canonical?: string }) {
  if (typeof document === 'undefined') return;
  document.title = input.title;
  const ensure = (selector: string, createTag: 'meta' | 'link', attr: string, value: string, extra?: Record<string, string>) => {
    let el = document.head.querySelector(selector) as HTMLMetaElement | HTMLLinkElement | null;
    if (!el) {
      el = document.createElement(createTag) as HTMLMetaElement | HTMLLinkElement;
      Object.entries(extra ?? {}).forEach(([key, next]) => el?.setAttribute(key, next));
      document.head.appendChild(el);
    }
    el.setAttribute(attr, value);
  };
  ensure('meta[name="description"]', 'meta', 'content', input.description, { name: 'description' });
  if (input.canonical) ensure('link[rel="canonical"]', 'link', 'href', input.canonical, { rel: 'canonical' });
}
