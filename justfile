# List recipes
default:
    @just --list

# Download fonts for new entries in fonts.json
update:
    node update.mjs

# Verify that every stylesheet and font file is complete
check:
    node update.mjs --check

# Serve the fonts at http://localhost:5079
dev:
    python3 -m http.server 5079 --bind 127.0.0.1
