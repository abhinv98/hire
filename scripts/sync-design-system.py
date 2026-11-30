"""Copies the design system into the app: tokens.json becomes src/styles/tokens.css and the component
stylesheet becomes src/styles/components.css. Run it again whenever the design system changes:

    python scripts/sync-design-system.py
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, "..")
DS = os.path.join(APP, "..", "design-system", "project")
tok = json.load(open(os.path.join(DS, "tokens.json"), encoding="utf-8"))


def theme(name):
    lines = []
    for c in tok["color"]["tokens"]:
        v = c["value"]
        lines.append(f"  --{c['name']}: {v if isinstance(v, str) else v.get(name, v['light'])};")
    return "\n".join(lines)


rest = "\n".join(f"  --{s['name']}: {s['value']};" for s in tok["shadow"]["tokens"] + tok["spacing"]["tokens"] + tok["radius"]["tokens"])
css = f"""/* Generated from the design system's tokens.json by scripts/sync-design-system.py. Edit the tokens there, not here. */
:root {{
{theme("light")}
{rest}
  --font-display: var(--font-anek), system-ui, sans-serif;
  --font-text: var(--font-anek), system-ui, sans-serif;
  --font-ui: var(--font-hanken), var(--font-anek), system-ui, sans-serif;
  --font-logo: var(--font-montserrat), system-ui, sans-serif;
}}
@media (prefers-color-scheme: dark) {{
  :root:not([data-theme="light"]) {{
{theme("dark")}
    color-scheme: dark;
  }}
}}
:root[data-theme="dark"] {{
{theme("dark")}
  color-scheme: dark;
}}
"""
out = os.path.join(APP, "src", "styles")
os.makedirs(out, exist_ok=True)
open(os.path.join(out, "tokens.css"), "w", encoding="utf-8", newline="\n").write(css)

bundle = open(os.path.join(DS, "components", "bundle.css"), encoding="utf-8").read()
bundle = re.sub(r"/\* The seal:.*?\n\n", "", bundle, flags=re.S)
bundle = bundle.replace("/* Pakka components.", "/* Design system components (class prefix pk-), copied by scripts/sync-design-system.py.")
open(os.path.join(out, "components.css"), "w", encoding="utf-8", newline="\n").write(bundle)
print("tokens.css and components.css written")
