"""Public preview pages for portfolio projects without a working custom domain."""
from html import escape

def render_preview(project):
    name = escape(project['name'])
    source = project.get('preview_source')
    header = f'<header><a class="brand" href="/projecten/" aria-label="Terug naar Work"><img src="/assets/marleo-email-wordmark.svg" alt="Marleo" width="155" height="32"></a><h1>{name}</h1><a href="/projecten/">Work</a></header>'
    if source:
        content = f'<main class="live"><iframe src="{escape(source, quote=True)}" title="Websitevoorbeeld van {name}" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></main>'
    else:
        mobile = '' if project.get('desktop_only') else f'<figure class="phone"><img src="/assets/work/{project["img"]}-m.webp" alt="{name} op mobiel" width="390" height="800"></figure>'
        content = f'<main class="archive"><p>Opgeslagen websitevoorbeeld</p><div class="screens"><figure class="desktop"><img src="/assets/work/{project["img"]}-1440.webp" alt="{name} op desktop" width="1440" height="900"></figure>{mobile}</div></main>'
    return f'''<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>{name} · Websitevoorbeeld · Marleo</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#0b0b12;color:#f8f6fa;font:15px Arial,sans-serif}}header{{height:64px;display:flex;align-items:center;gap:24px;padding:12px 24px;border-bottom:1px solid #ffffff20}}header h1{{font-size:16px;margin:0;font-weight:500;flex:1}}a{{color:inherit;text-decoration:none}}a:focus-visible{{outline:2px solid #ff794c;outline-offset:5px}}.brand{{display:flex}}.brand img{{display:block;width:155px;height:auto}}.live{{height:calc(100dvh - 64px);height:calc(100vh - 64px)}}@supports(height:100dvh){{.live{{height:calc(100dvh - 64px)}}}}iframe{{display:block;width:100%;height:100%;border:0;background:#fff}}.archive{{padding:30px 24px;max-width:1600px;margin:auto}}.archive p{{color:#bbb2c2;margin:0 0 24px}}.screens{{display:flex;align-items:start;gap:24px}}figure{{margin:0;border:6px solid #25232b;border-radius:16px;overflow:hidden;background:#17151e}}figure img{{display:block;width:100%;height:auto}}.desktop{{flex:1;min-width:0}}.phone{{width:22%;flex-shrink:0;border-radius:24px}}@media(max-width:600px){{header{{padding:12px;gap:14px}}.brand img{{width:105px}}header h1{{font-size:13px}}.archive{{padding:24px 12px}}.screens{{display:block}}.phone{{width:75%;max-width:390px;margin:24px auto}}}}
</style></head><body>{header}{content}</body></html>
'''
