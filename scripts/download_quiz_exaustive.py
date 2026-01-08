#!/usr/bin/env python3
"""
Exhaustive Quiz Image Downloader (v9 - Parallel & Batched)
-----------------------------------------------------------
Uses Google Gemini API with grounded Google Search to discover:
- Subjects of interest for each topic
- Exhaustive lists for each subject (official/fandom)
- Best official art via Parallel, Batched AI Processing

Features:
- Parallel Google Searches (ThreadPool)
- Batch Gemini Validation (50 items/prompt)
- 3-Stage Retry Logic (Official -> Wiki -> Localized)
"""

import os
import sys
import json
import shutil
import requests
import time
import concurrent.futures
import threading
import base64

from pathlib import Path
from collections import defaultdict
import hashlib

# Load environment variables
try:
    from dotenv import load_dotenv
    load_dotenv(override=True)
    load_dotenv(".env.local", override=True)
except ImportError:
    print("⚠️ python-dotenv not installed. Run 'pip install python-dotenv'")

# Google Genai for Gemini API
try:
    from google import genai
    from google.genai import types
    HAS_GENAI = True
except ImportError:
    HAS_GENAI = False
    print("⚠️ google-genai not installed. Run 'pip install google-genai'")

BASE_DIR = Path(__file__).resolve().parent.parent
OUTPUT_BASE = BASE_DIR / "local-work" / "data-prep" / "topics"
HEADERS = {"User-Agent": "QuizGen/9.0"}

# Warning - Forbidden behavior:
# DO NOT CHANGE THIS MODEL NAME.
GEMINI_MODEL = "gemini-3-flash-preview"

# Constraints
MIN_VALUES = 6
MAX_VALUES = 300
BATCH_SIZE = 40  # Items per Gemini batch (Text only)
MAX_THREADS = 8  # Parallel downloads/searches
IMAGES_PER_SEARCH = 12  # Number of images to fetch per Google search
MAX_SOURCE_DISCOVERY_RETRIES = 4  # Max Gemini calls to discover new image sources



# ==============================================================================
# TOPICS LIST
# ==============================================================================

TOPICS = [
]

# ==============================================================================
# API CONFIGURATION
# ==============================================================================

GEMINI_API_KEY = (
    os.environ.get("GOOGLE_GENAI_API_KEY") or
    os.environ.get("GEMINI_API_KEY") or
    os.environ.get("GOOGLE_API_KEY")
)
GOOGLE_API_KEY = os.environ.get("GOOGLE_API_KEY")
GOOGLE_CX = os.environ.get("GOOGLE_CX")

# Wikimedia OAuth2 credentials (for better rate limits)
WIKIMEDIA_CLIENT_ID = os.environ.get("WIKIMEDIA_CLIENT_ID")
WIKIMEDIA_CLIENT_SECRET = os.environ.get("WIKIMEDIA_CLIENT_SECRET")
WIKIMEDIA_USER_AGENT = os.environ.get("WIKIMEDIA_USER_AGENT", "QuizImageBot/1.0 (https://github.com/quiz-bot; contact@example.com)")
_wikimedia_access_token = None  # Cached token

def get_wikimedia_access_token() -> str:
    """Get Wikimedia OAuth2 access token using client credentials flow."""
    global _wikimedia_access_token
    if _wikimedia_access_token:
        return _wikimedia_access_token
    
    if not WIKIMEDIA_CLIENT_ID or not WIKIMEDIA_CLIENT_SECRET:
        return None
    
    try:
        resp = requests.post(
            "https://meta.wikimedia.org/w/rest.php/oauth2/access_token",
            headers={"User-Agent": WIKIMEDIA_USER_AGENT},
            data={
                "grant_type": "client_credentials",
                "client_id": WIKIMEDIA_CLIENT_ID,
                "client_secret": WIKIMEDIA_CLIENT_SECRET,
            },
            timeout=10
        )
        if resp.status_code == 200:
            _wikimedia_access_token = resp.json().get("access_token")
            return _wikimedia_access_token
        else:
            print(f"⚠️ Wikimedia OAuth2 failed: {resp.status_code} - {resp.text[:100]}")
    except Exception as e:
        print(f"⚠️ Wikimedia OAuth2 error: {e}")
    return None

print(f"------------ DEBUG CREDENTIALS ------------")
print(f"GEMINI_API_KEY: {'✓ Found' if GEMINI_API_KEY else '✗ Missing'}")
print(f"GOOGLE_API_KEY: {'✓ Found' if GOOGLE_API_KEY else '✗ Missing'}")
print(f"GOOGLE_CX:      {'✓ Found' if GOOGLE_CX else '✗ Missing'}")
print(f"WIKIMEDIA_CLIENT_ID: {'✓ Found' if WIKIMEDIA_CLIENT_ID else '✗ Missing'}")
print(f"-------------------------------------------")

# Initialize Gemini client
gemini_client = None
if HAS_GENAI and GEMINI_API_KEY:
    gemini_client = genai.Client(api_key=GEMINI_API_KEY)

# ==============================================================================
# HELPER FUNCTIONS
# ==============================================================================

def ensure_dir(path: Path):
    path.mkdir(parents=True, exist_ok=True)

def sanitize_filename(name: str) -> str:
    """Clean name for filesystem use."""
    return "".join(c if c.isalnum() or c in " -_" else "" for c in name).strip()

def download_file(url: str, path: Path, min_size: int = 1000) -> bool:
    """Download image file with validation."""
    if path.exists() and path.stat().st_size > min_size:
        return True
    try:
        resp = requests.get(url, headers=HEADERS, timeout=15)
        if resp.status_code == 200:
            ctype = resp.headers.get("Content-Type", "").lower()
            if "image" not in ctype:
                return False
            with open(path, 'wb') as f:
                f.write(resp.content)
            if path.stat().st_size < min_size:
                path.unlink()
                return False
            return True
    except Exception:
        pass
    if path.exists():
        path.unlink()
    return False

# ==============================================================================
# GEMINI AI FUNCTIONS
# ==============================================================================

def safe_generate_json(prompt: str, config=None, retries: int = 3) -> dict:
    """Safe wrapper for Gemini JSON generation with retries."""
    if not gemini_client:
        return {}

    for attempt in range(retries):
        try:
            response = gemini_client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=config,
            )
            text = response.text.strip()
            # Clean markdown
            if text.startswith("```"):
                text = text.split("```")[1]
                if text.startswith("json"):
                    text = text[4:]
            text = text.strip()
            if not text:
                raise ValueError("Empty response text from Gemini")

            return json.loads(text)
        except Exception as e:
            if attempt == retries - 1:
                print(f"    ⚠️ Gemini JSON Error (Final): {e}")
                # print(f"    Raw Text: {text!r}") # Debug only
                return {}
            time.sleep(1) # Wait before retry
    return {}

def discover_subjects(topic: str) -> dict:
    """
    Use Gemini with Google Search to discover subjects.
    Returns: {"main_language": "en", "subjects": [{"name": "...", ...}, ...]}
    """
    if not gemini_client:
        return {"main_language": "en", "subjects": []}

    prompt = f"""You are researching "{topic}" for a "like or not like" mini game quiz app.

Search on official websites and fandom wikis to find:
1. The main language of the topic (e.g., "en" for English games, "ja" for Japanese anime, "fr" for French content)
2. A LIST of URL PATTERNS for official wikis, databases, or galeries. IMPORTANT.
   - Example: ["https://leagueoflegends.fandom.com/wiki/{{name}}", "https://u.gg/lol/champions/{{name}}"]
   - Always try to find at least 2 different sources if possible.
3. The SPACING character used in wiki URLs (usually "_" or "-").
4. What subjects/categories users are most interested about.

### SUGGESTED OFFICIAL SOURCES (Select relevant ones based on topic nature):
- **Everyday Objects / Animals / Plants**:
  - "https://commons.wikimedia.org/wiki/Category:{{name}}" (Best for generic items)
  - "https://en.wiktionary.org/wiki/{{name}}"
- **Famous People (Politics, History, Stars)**:
  - "https://en.wikipedia.org/wiki/{{name}}"
  - "https://commons.wikimedia.org/wiki/Category:{{name}}"
  - "https://commons.wikimedia.org/wiki/{{name}}"
- **Music (Albums, Bands)**:
  - "https://en.wikipedia.org/wiki/{{name}}" (Often has cover art)
- **Events (Historical, Concerts, Battles, Scientific Discoveries)**:
  - "https://en.wikipedia.org/wiki/{{name}}"
  - "https://commons.wikimedia.org/wiki/Category:{{name}}"

INSTRUCTIONS FOR URL PATTERNS:
- If the topic fits one of the above categories, YOU MUST include the relevant Wikipedia/Wikimedia patterns.
- For niche topics (Video Games, Anime), prefer Fandom/Gamepedia/Official Wikis.
- Ensure the pattern uses `{{name}}` as the placeholder.

Don't just look for "Characters" or "Items". But you do not have to overcomplicate things. If a groupping is simple and seems fun, do it.
Look for broader themes, specific skills, or historical periods that define the topic.
Examples:
- "Music Styles" (if topic is Music)
- "High Skill Tricks" (if topic is Skateboarding or Rocket League)
- "Art Periods" (if topic is Art History)
- "Boss Mechanics" (if topic is a Raid Game)
- "Architecture Styles" (if topic is Architecture)
- "Opening Moves" (if topic is Chess)
- "Famous Glitches" (if topic is Speedrunning)
- "Famous Battles" (if topic is History)
- "Scientific Discoveries" (if topic is Science)

Return ONLY subjects that:
1. Have visual elements that can be shown as images
2. Would be fun for users to vote "like" or "not like" on, like on party event
3. Have between {MIN_VALUES} and {MAX_VALUES} distinct values

IMPORTANT: Use the main language of the topic for all names.
For example, if the topic is French (like Dofus), use French names for subjects.

Return your answer as a JSON object with this format:
{{
  "main_language": "fr",
  "direct_url_patterns": [
    "https://dofus.fandom.com/wiki/{{name}}", 
    "https://www.dofus.com/fr/mmorpg/encyclopedie/{{name}}"
  ],
  "wiki_spacing": "_",
  "subjects": [
    {{"name": "Subject Name in main language", "search_term": "search term for wiki", "estimated_count": <number>}},
    ...
  ]
}}
"""
    grounding_tool = types.Tool(google_search=types.GoogleSearch())
    config = types.GenerateContentConfig(
        tools=[grounding_tool],
        response_mime_type="application/json"
    )
    
    result = safe_generate_json(prompt, config=config)
    if not result:
        return {"main_language": "en", "subjects": []}
    return result

def get_exhaustive_list(topic: str, subject: dict, language: str = "en") -> dict:
    """
    Get a complete list of all values for a subject.
    """
    if not gemini_client:
        return {"list_name": subject["name"], "total_found": 0, "list_values": []}

    subject_name = subject["name"]
    search_term = subject.get("search_term", subject_name)
    
    lang_instruction = f"Use {language.upper()} language for all names." if language != "en" else "Use English names."

    prompt = f"""You are creating an exhaustive list for a "{topic}" like-or-not-like mini game quiz.
Subject/Category: {subject_name}

IMPORTANT INSTRUCTIONS:
1. Search Wikipedia, official sources, and reliable databases for a COMPLETE list of {search_term}
2. Find the TOTAL count of {subject_name} that exists in real life or in the topic's universe
3. Make sure your list matches that total count - NO missing items
4. Only include items that have images available (photos, artwork, illustrations)
5. {lang_instruction}
6. These items will be shown to users who will vote "like" or "not like"

TOPIC TYPE AWARENESS:
- For REAL-WORLD topics (Fruits, Animals, Countries, Historical Figures, Music Artists):
  Use Wikipedia, encyclopedias, and factual sources. Return REAL items only.
- For FICTIONAL topics (Video Games, Anime, Movies):
  Use fandom wikis and official sources. Return items from that fictional universe.

CRITICAL - EXTRA CAREFUL:
- You MUST verify that every single item returned is ACTUALLY a "{subject_name}".
- Do NOT include items that are unrelated to the topic "{topic}".
- For "{topic}" with subject "{subject_name}", only return items that genuinely belong to this category.
- Example: If topic is "Fruits" and subject is "Common Fruits", return Apple, Banana, Orange - NOT Blade, Rocket, Bomb.
- Be precise and factual.

Return your answer as a JSON object with this exact format:
{{
  "list_name": "{subject_name}",
  "total_found": <number of items found>,
  "list_values": ["Name1", "Name2", ...]
}}
"""
    grounding_tool = types.Tool(google_search=types.GoogleSearch())
    config = types.GenerateContentConfig(
        tools=[grounding_tool],
        response_mime_type="application/json"
    )
    
    result = safe_generate_json(prompt, config=config)
    
    # Type safety: ensure result is a dict
    if not isinstance(result, dict):
        print(f"    ⚠️ Unexpected result type: {type(result)}, expected dict")
        return {"list_name": subject_name, "total_found": 0, "list_values": []}
    
    # Validation/Logging
    if result:
        print(f"    📋 Found {len(result.get('list_values', []))} items (wiki total: {result.get('total_found', '?')})")
    else:
        print(f"    ❌ Failed to get list for {subject_name}")
        
    return result

def generate_negative_search_terms(topic: str, subject: str, values: list) -> dict:
    """
    Use Gemini to generate negative search terms for disambiguation.
    Helps avoid finding more popular items with the same name.
    Example: "Cassiopeia" in LoL -> add "-astronomy -constellation" to avoid astronomy results.
    
    Returns: {"ItemName": "negative terms" or None, ...}
    """
    if not gemini_client or not values:
        return {}
    
    print(f"    🔍 Generating negative search terms for {len(values)} items...")
    
    # Process in batches to avoid token limits
    BATCH_SIZE_NEGATIVE = 50
    all_negatives = {}
    
    # Build all batch prompts
    batches = []
    for i in range(0, len(values), BATCH_SIZE_NEGATIVE):
        batch = values[i:i + BATCH_SIZE_NEGATIVE]
        prompt = f"""You are helping with Google Image Search disambiguation for a "{topic}" quiz.
TOPIC: {topic}
SUBJECT/CATEGORY: {subject}

For each item name below, determine if it could be confused with something MORE POPULAR or UNRELATED when searching on Google Images.
If so, provide negative search terms (prefixed with -) to exclude irrelevant results.

CONSIDER THESE DISAMBIGUATION CATEGORIES:
- CELEBRITIES: Actors, musicians, athletes, influencers with similar names
- FAMOUS CONCEPTS: Mythology, astronomy, history, geography references
- EVERYDAY OBJECTS: Common items, animals, plants with the same name
- VOCABULARY WORDS: Common English or other language words that have different meanings
- OTHER MEDIA: Characters from other games, movies, TV shows, books

EXAMPLES:
- "Cassiopeia" (League of Legends champion) -> "-astronomy -constellation -mythology -stars" (the star constellation is more famous)
- "Zac" (League of Legends champion) -> "-efron -actor -celebrity -zac efron" (Zac Efron the actor is more famous)
- "Phoenix" (Valorant agent) -> "-arizona -city -bird -mythology -marvel" (city, bird, and Marvel character are more famous)
- "Widow" (Overwatch) -> "-spider -black widow marvel -scarlett johansson" (Marvel character is more famous)
- "Sombra" (Overwatch) -> null (name is unique enough to gaming)
- "Ahri" (League of Legends) -> null (name is invented, no disambiguation needed)
- "Vi" (League of Legends) -> "-word -roman numeral" (common word/numeral)

RULES:
1. Only provide negatives if the name is AMBIGUOUS or shares name with something MORE FAMOUS than the {topic} character
2. Return null if the name is unique/invented enough that Google will find the right results
3. Keep negative terms short and relevant
4. Think about what a typical Google user might find INSTEAD of the {topic} {subject}
5. Include celebrity names if there's a famous person with the same name

CRITICAL SAFETY CHECK: 
Ensure your negative terms do NOT exclude the correct subject!
- If the character is "Viper" (Valorant), do NOT use "-snake" broadly if they have snake motifs. Use "-animal -reptile -nature" instead.
- If the character is "Rock" (some game), do NOT use "-stone" if they look like stone. Use "-geology -mineral".
- Target the SPECIFIC conflicts (e.g. "-actor", "-band", "-movie"), do not accidentally ban the character's own visual traits.

ITEMS from {topic} - {subject}:
{json.dumps(batch, ensure_ascii=False)}

Return JSON object mapping item names to their negative search terms (string) or null:
{{"Item1": "-term1 -term2", "Item2": null, ...}}
"""
        batches.append(prompt)
    
    # Process all batches in parallel
    with concurrent.futures.ThreadPoolExecutor(max_workers=min(len(batches), MAX_THREADS)) as executor:
        config = types.GenerateContentConfig(response_mime_type="application/json")
        futures = [executor.submit(safe_generate_json, prompt, config) for prompt in batches]
        for future in concurrent.futures.as_completed(futures):
            result = future.result()
            if result and isinstance(result, dict):
                for item, negatives in result.items():
                    if negatives and isinstance(negatives, str):
                        all_negatives[item] = negatives
    
    if not all_negatives:
         print("    ⚠️ No negative terms generated")
    else:
        non_null_count = len([v for v in all_negatives.values() if v])
        print(f"    ✅ Generated {non_null_count} negative search terms")
    
    return all_negatives

def generate_wiki_search_terms(topic: str, subject: str, values: list) -> dict:
    """
    Use Gemini to generate proper Wikipedia page names for each item.
    Avoids disambiguation issues by providing the exact Wikipedia article title.
    
    Example: "Eruption" in disco topic -> "Eruption_(band)"
    
    Returns: {"ItemName": "Wikipedia_Page_Name", ...}
    """
    if not gemini_client or not values:
        return {}
    
    print(f"    🔍 Generating Wikipedia search terms for {len(values)} items...")
    
    BATCH_SIZE_WIKI = 50
    all_wiki_terms = {}
    
    batches = []
    for i in range(0, len(values), BATCH_SIZE_WIKI):
        batch = values[i:i + BATCH_SIZE_WIKI]
        prompt = f"""You are helping find the CORRECT Wikipedia page for items in a "{topic}" quiz.
TOPIC: {topic}
SUBJECT/CATEGORY: {subject}

For each item below, provide the EXACT Wikipedia article title that leads to the correct page.
Wikipedia uses disambiguation suffixes like "_(band)", "_(video_game)", "_(singer)" to distinguish between same-named articles.

CRITICAL RULES:
1. The Wikipedia title MUST lead to an article about the item AS IT RELATES TO "{topic}" / "{subject}"
2. Use underscores for spaces (e.g., "The_Beatles" not "The Beatles")
3. Include disambiguation suffix if needed (e.g., "Eruption_(band)" for the disco band, not "Eruption" which leads to volcanic eruption)
4. If the item name is unique enough, just use the name with underscores
5. Think about what Wikipedia page would have the OFFICIAL IMAGE we need

EXAMPLES:
- "Eruption" (disco band) -> "Eruption_(band)"
- "Queen" (band) -> "Queen_(band)"
- "Phoenix" (if band) -> "Phoenix_(band)"
- "Phoenix" (if Valorant agent) -> "Phoenix_(Valorant)"
- "Ahri" (League of Legends) -> "Ahri" (unique enough)
- "The Weeknd" -> "The_Weeknd"
- "Led Zeppelin" -> "Led_Zeppelin"
- "Daft Punk" -> "Daft_Punk"

ITEMS from {topic} - {subject}:
{json.dumps(batch, ensure_ascii=False)}

Return JSON object mapping item names to their Wikipedia page title:
{{"Item1": "Wikipedia_Title", "Item2": "Wikipedia_Title_(disambiguation)", ...}}
"""
        batches.append((batch, prompt))
    
    # Process all batches in parallel
    with concurrent.futures.ThreadPoolExecutor(max_workers=min(len(batches), MAX_THREADS)) as executor:
        # Disable thinking for faster response (no grounding needed, just mapping)
        config = types.GenerateContentConfig(
            response_mime_type="application/json",
            thinking_config=types.ThinkingConfig(thinking_budget=0)
        )
        futures = {executor.submit(safe_generate_json, prompt, config): batch for batch, prompt in batches}
        for future in concurrent.futures.as_completed(futures):
            result = future.result()
            if result and isinstance(result, dict):
                for item, wiki_term in result.items():
                    if wiki_term and isinstance(wiki_term, str):
                        all_wiki_terms[item] = wiki_term
    
    if all_wiki_terms:
        print(f"    ✅ Generated {len(all_wiki_terms)} Wikipedia search terms")
    else:
        print("    ⚠️ No Wikipedia terms generated")
    
    return all_wiki_terms

# Wikipedia API User-Agent (uses env variable for proper identification)
WIKI_USER_AGENT = WIKIMEDIA_USER_AGENT

def _download_single_wiki_image(args: tuple) -> tuple:
    """Helper function to download a single Wikipedia image with retries."""
    item_name, thumbnail_url, page_title, debug = args
    
    img_headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": "https://en.wikipedia.org/",
    }
    
    # Add OAuth2 token if available
    wiki_token = get_wikimedia_access_token()
    if wiki_token:
        img_headers["Authorization"] = f"Bearer {wiki_token}"
    
    max_retries = 3
    for retry in range(max_retries):
        try:
            img_resp = requests.get(thumbnail_url, headers=img_headers, timeout=10)
            
            if img_resp.status_code == 429:
                wait_time = (2 ** retry)  # 1s, 2s, 4s exponential backoff
                if debug:
                    print(f"       [DEBUG] Rate limit for '{item_name}', waiting {wait_time}s (retry {retry + 1}/{max_retries})")
                time.sleep(wait_time)
                continue
            
            if img_resp.status_code == 200:
                ctype = img_resp.headers.get("Content-Type", "image/jpeg").split(";")[0]
                if len(img_resp.content) > 3000:  # 3KB minimum
                    return (item_name, {
                        "data": img_resp.content,
                        "mime": ctype,
                        "url": thumbnail_url,
                        "source": f"Wikipedia API: {page_title}"
                    })
                else:
                    if debug:
                        print(f"       [DEBUG] Image too small for '{item_name}': {len(img_resp.content)} bytes")
                    return (item_name, None)
            else:
                if debug:
                    print(f"       [DEBUG] Image download failed for '{item_name}': HTTP {img_resp.status_code}")
                return (item_name, None)
        except Exception as e:
            if debug:
                print(f"       [DEBUG] Image download exception for '{item_name}': {e}")
            if retry == max_retries - 1:
                return (item_name, None)
    
    return (item_name, None)


def fetch_wikipedia_images_batch(items: list, wiki_terms_map: dict = None, lang: str = "en", debug: bool = False) -> dict:
    """
    Use Wikipedia's official API to fetch page images for multiple items.
    Supports batching up to 50 titles per request (Wikipedia's limit).
    Downloads images in parallel batches for speed with rate limit handling.
    
    Args:
        items: List of item names to fetch images for
        wiki_terms_map: Optional mapping of item names to Wikipedia page titles
        lang: Wikipedia language code (default: "en")
        debug: If True, print detailed debug information
    
    Returns: {item_name: {"data": bytes, "mime": str, "url": str, "source": str} or None}
    """
    results = {}
    
    if not items:
        return results
    
    # Build title mapping
    title_to_item = {}
    for item in items:
        wiki_title = wiki_terms_map.get(item, item.replace(" ", "_")) if wiki_terms_map else item.replace(" ", "_")
        title_to_item[wiki_title] = item
    
    all_titles = list(title_to_item.keys())
    
    if debug:
        print(f"       [DEBUG] Wikipedia API: {len(all_titles)} titles to query")
        print(f"       [DEBUG] Sample titles: {all_titles[:5]}")
    
    # Phase 1: Collect all thumbnail URLs from Wikipedia API
    API_BATCH_SIZE = 50  # Wikipedia API limit
    images_to_download = []  # List of (item_name, thumbnail_url, page_title)
    pages_found = 0
    
    for i in range(0, len(all_titles), API_BATCH_SIZE):
        batch_titles = all_titles[i:i + API_BATCH_SIZE]
        titles_param = "|".join(batch_titles)
        
        api_url = f"https://{lang}.wikipedia.org/w/api.php"
        params = {
            "action": "query",
            "titles": titles_param,
            "prop": "pageimages",
            "pithumbsize": 500,
            "format": "json",
            "redirects": 1
        }
        
        headers = {"User-Agent": WIKI_USER_AGENT, "Accept": "application/json"}
        
        # Add OAuth2 token if available (for better rate limits)
        wiki_token = get_wikimedia_access_token()
        if wiki_token:
            headers["Authorization"] = f"Bearer {wiki_token}"
        
        try:
            resp = requests.get(api_url, params=params, headers=headers, timeout=15)
            
            if resp.status_code == 429:
                print(f"       ⚠️ Wikipedia API rate limit hit, waiting 2s...")
                time.sleep(2)
                resp = requests.get(api_url, params=params, headers=headers, timeout=15)
            
            if resp.status_code != 200:
                print(f"       ⚠️ Wikipedia API error: HTTP {resp.status_code}")
                continue
                
            data = resp.json()
            
            if debug and i == 0:
                print(f"       [DEBUG] API Response keys: {list(data.keys())}")
                if "query" in data:
                    print(f"       [DEBUG] Query keys: {list(data['query'].keys())}")
                    pages = data['query'].get('pages', {})
                    print(f"       [DEBUG] Pages count: {len(pages)}")
                    for pid, pdata in list(pages.items())[:2]:
                        print(f"       [DEBUG] Page {pid}: {pdata}")
            
            # Handle normalized titles and redirects
            normalized_map = {}
            if "query" in data:
                for n in data["query"].get("normalized", []):
                    normalized_map[n["to"]] = n["from"]
                for r in data["query"].get("redirects", []):
                    normalized_map[r["to"]] = r["from"]
            
            pages = data.get("query", {}).get("pages", {})
            
            for page_id, page_data in pages.items():
                if page_id == "-1":
                    continue
                
                pages_found += 1
                page_title = page_data.get("title", "")
                
                # Find original item name
                original_title = page_title.replace(" ", "_")
                if original_title in title_to_item:
                    item_name = title_to_item[original_title]
                elif page_title in normalized_map:
                    lookup = normalized_map[page_title].replace(" ", "_")
                    item_name = title_to_item.get(lookup)
                else:
                    item_name = None
                    for t, i in title_to_item.items():
                        if t.lower().replace("_", " ") == page_title.lower():
                            item_name = i
                            break
                
                if not item_name:
                    if debug:
                        print(f"       [DEBUG] Could not match page '{page_title}' to any item")
                    continue
                
                thumbnail_url = page_data.get("thumbnail", {}).get("source")
                if not thumbnail_url:
                    if debug:
                        print(f"       [DEBUG] No thumbnail for '{page_title}'")
                    continue
                
                images_to_download.append((item_name, thumbnail_url, page_title, debug))
                    
        except Exception as e:
            print(f"       ⚠️ Wikipedia API batch error: {e}")
            continue
        
        if i + API_BATCH_SIZE < len(all_titles):
            time.sleep(0.3)
    
    # Phase 2: Download images in smaller batches to avoid rate limits
    DOWNLOAD_BATCH_SIZE = 3  # Reduced from 10 to avoid Wikipedia rate limits
    images_downloaded = 0
    
    for i in range(0, len(images_to_download), DOWNLOAD_BATCH_SIZE):
        batch = images_to_download[i:i + DOWNLOAD_BATCH_SIZE]
        
        with concurrent.futures.ThreadPoolExecutor(max_workers=DOWNLOAD_BATCH_SIZE) as executor:
            futures = [executor.submit(_download_single_wiki_image, args) for args in batch]
            for future in concurrent.futures.as_completed(futures):
                item_name, result = future.result()
                if result:
                    results[item_name] = result
                    images_downloaded += 1
        
        # Rate limit between batches - increased delay
        if i + DOWNLOAD_BATCH_SIZE < len(images_to_download):
            time.sleep(1.0)
    
    if debug:
        print(f"       [DEBUG] Summary: {pages_found} pages found, {len(images_to_download)} with thumbnails, {images_downloaded} downloaded")
    
    return results

def fetch_direct_image_from_patterns(item_name: str, url_patterns: list, spacing: str = "_", wiki_name: str = None, debug: bool = False) -> dict:
    """
    Attempts to download an image directly from ONE of the provided URL patterns.
    Stops at the first success.
    
    Args:
        item_name: Display name of the item
        url_patterns: List of URL patterns with {name} placeholder
        spacing: Character to replace spaces with (default: "_")
        wiki_name: Optional Wikipedia-specific name (e.g., "Eruption_(band)") to use instead of item_name
        debug: If True, print detailed failure reasons
    """
    if not url_patterns:
        if debug:
            print(f"          [DEBUG] {item_name}: No URL patterns provided")
        return None
    
    # Use wiki_name if provided (already formatted with disambiguation)
    # Otherwise, normalize the item_name
    normalized_name = wiki_name if wiki_name else item_name.replace(" ", spacing)
    
    for pattern in url_patterns:
        if "{name}" not in pattern:
            continue
            
        target_url = pattern.format(name=normalized_name)
        
        try:
            # 1. Fetch Page
            resp = requests.get(target_url, headers=HEADERS, timeout=5)
            if resp.status_code != 200:
                if debug:
                    print(f"          [DEBUG] {item_name}: {target_url} -> HTTP {resp.status_code}")
                continue
                
            # 2. Extract og:image
            content = resp.text
            og_marker = '<meta property="og:image" content="'
            start = content.find(og_marker)
            if start == -1:
                # Try alternate marker
                og_marker = '<meta content="' 
                twitter_marker = '<meta name="twitter:image" content="'
                start = content.find(twitter_marker)
                
            if start == -1:
                if debug:
                    print(f"          [DEBUG] {item_name}: {target_url} -> No og:image/twitter:image meta tag")
                continue
                
            if og_marker in content:
                marker = og_marker
            elif '<meta name="twitter:image" content="' in content:
                marker = '<meta name="twitter:image" content="'
            else:
                if debug:
                    print(f"          [DEBUG] {item_name}: {target_url} -> Marker logic failed")
                continue

            start_url = content.find(marker) + len(marker)
            end_url = content.find('"', start_url)
            
            if start_url == -1 or end_url == -1:
                if debug:
                    print(f"          [DEBUG] {item_name}: {target_url} -> Could not parse image URL from meta tag")
                continue
                
            image_url = content[start_url:end_url]
            
            # 3. Cleanup URL
            if not image_url.startswith("http"):
                if debug:
                    print(f"          [DEBUG] {item_name}: {target_url} -> Invalid image URL: {image_url[:50]}")
                continue
                
            # 4. Download Image
            img_resp = requests.get(image_url, headers=HEADERS, timeout=8)
            if img_resp.status_code == 200:
                ctype = img_resp.headers.get("Content-Type", "").lower()
                img_size = len(img_resp.content)
                if (("image" in ctype or "octet-stream" in ctype) and img_size > 5000):
                    return {
                        "data": img_resp.content,
                        "mime": ctype.split(";")[0],
                        "url": image_url,
                        "source": f"Direct: {target_url}"
                    }
                else:
                    if debug:
                        if "image" not in ctype:
                            print(f"          [DEBUG] {item_name}: Image wrong type ({ctype})")
                        else:
                            print(f"          [DEBUG] {item_name}: Image too small ({img_size} bytes < 5KB)")
            else:
                if debug:
                    print(f"          [DEBUG] {item_name}: Image download failed HTTP {img_resp.status_code}")
        except Exception as e:
            if debug:
                print(f"          [DEBUG] {item_name}: Exception - {type(e).__name__}: {e}")
        
    return None

# ==============================================================================
# ITERATIVE IMAGE DISCOVERY (Gemini-Grounded)
# ==============================================================================

def discover_image_source_patterns(
    topic: str,
    subject: str,
    elements: list,
    already_tried_patterns: list = None,
    debug: bool = False
) -> list:
    """
    Use Gemini with Google Search grounding to discover URL patterns for images.
    Returns a list of URL patterns with {name} placeholder.
    
    Args:
        topic: The overall topic (e.g., "League of Legends")
        subject: The interest/category (e.g., "Champions")
        elements: Sample element names to help Gemini understand what we're looking for
        already_tried_patterns: Patterns already tried (to exclude from suggestions)
        debug: Enable verbose logging
    
    Returns: List of URL pattern strings like ["https://wiki.example.com/{name}", ...]
    """
    if not gemini_client:
        return []
    
    already_tried = already_tried_patterns or []
    sample_elements = elements[:5] if len(elements) > 5 else elements
    
    exclusion_note = ""
    if already_tried:
        exclusion_note = f"""
IMPORTANT - DO NOT SUGGEST THESE ALREADY-TRIED PATTERNS:
{json.dumps(already_tried, indent=2)}

You MUST suggest DIFFERENT sources not in the above list.
"""
    
    prompt = f"""You are finding image sources for a "{topic}" quiz about "{subject}".

I need URL PATTERNS for official wikis, databases, or image galleries where I can find images of these items:
Sample items: {json.dumps(sample_elements, ensure_ascii=False)}

{exclusion_note}

SEARCH for:
1. Official wikis (fandom.com, gamepedia, official sites)
2. Image databases (Wikimedia Commons, official galleries)
3. Fan databases with official art
4. Any reliable source with high-quality images

REQUIREMENTS:
1. Each URL pattern MUST contain {{name}} placeholder for the item name
2. The URL should lead to a PAGE (not a direct image) containing the item's image
3. Prefer sources with og:image meta tags or prominent featured images
4. Suggest 2-5 different patterns from different sources

SPACING: Consider that item names may need:
- Underscores: "Ahri" -> "Ahri" or "The Weeknd" -> "The_Weeknd"
- Hyphens: "The-Weeknd"
- URL encoding: spaces as %20

Return JSON array of URL patterns:
["https://example.wiki.com/{{name}}", "https://another-db.com/items/{{name}}", ...]
"""

    grounding_tool = types.Tool(google_search=types.GoogleSearch())
    config = types.GenerateContentConfig(
        tools=[grounding_tool],
        response_mime_type="application/json"
    )
    
    result = safe_generate_json(prompt, config=config)
    
    if isinstance(result, list):
        # Filter out already-tried patterns
        new_patterns = [p for p in result if p not in already_tried and "{name}" in str(p)]
        if debug:
            print(f"       [DEBUG] Discovered {len(new_patterns)} new patterns (filtered from {len(result)})")
        return new_patterns
    elif isinstance(result, dict) and "patterns" in result:
        new_patterns = [p for p in result["patterns"] if p not in already_tried and "{name}" in str(p)]
        return new_patterns
    
    return []


def fetch_images_from_pattern_batch(
    pattern: str,
    elements: list,
    spacing: str = "_",
    debug: bool = False
) -> dict:
    """
    Try to fetch images for ALL elements using a single URL pattern in parallel.
    
    Args:
        pattern: URL pattern with {name} placeholder
        elements: List of element names to try
        spacing: Character to replace spaces with
        debug: Enable verbose logging
    
    Returns: {element_name: {"data": bytes, "mime": str, "url": str, "source": str} or None}
    """
    results = {}
    
    if "{name}" not in pattern:
        return results
    
    def fetch_single(element: str) -> tuple:
        """Fetch image for a single element."""
        normalized_name = element.replace(" ", spacing)
        target_url = pattern.replace("{name}", normalized_name)
        
        try:
            # 1. Fetch Page
            resp = requests.get(target_url, headers=HEADERS, timeout=8)
            if resp.status_code != 200:
                # Try alternate spacing
                if spacing == "_":
                    alt_name = element.replace(" ", "_")
                    alt_url = pattern.replace("{name}", alt_name)
                    resp = requests.get(alt_url, headers=HEADERS, timeout=8)
                    if resp.status_code != 200:
                        return (element, None)
                    target_url = alt_url
                else:
                    return (element, None)
            
            content = resp.text
            
            # 2. Extract image URL from meta tags
            image_url = None
            
            # Try og:image
            og_markers = [
                '<meta property="og:image" content="',
                '<meta content="', # followed by property="og:image"
                '<meta name="twitter:image" content="',
            ]
            
            for marker in og_markers:
                start = content.find(marker)
                if start != -1:
                    start_url = start + len(marker)
                    end_url = content.find('"', start_url)
                    if end_url != -1:
                        candidate = content[start_url:end_url]
                        if candidate.startswith("http") and ("image" in candidate.lower() or 
                            any(ext in candidate.lower() for ext in [".png", ".jpg", ".jpeg", ".webp"])):
                            image_url = candidate
                            break
            
            if not image_url:
                return (element, None)
            
            # 3. Download Image
            img_resp = requests.get(image_url, headers=HEADERS, timeout=10)
            if img_resp.status_code == 200:
                ctype = img_resp.headers.get("Content-Type", "").lower()
                if ("image" in ctype or "octet-stream" in ctype) and len(img_resp.content) > 5000:
                    return (element, {
                        "data": img_resp.content,
                        "mime": ctype.split(";")[0],
                        "url": image_url,
                        "source": f"Pattern: {pattern}"
                    })
            
            return (element, None)
            
        except Exception as e:
            if debug:
                print(f"          [DEBUG] {element}: {e}")
            return (element, None)
    
    # Parallel fetch for all elements
    with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_THREADS) as executor:
        futures = [executor.submit(fetch_single, elem) for elem in elements]
        for future in concurrent.futures.as_completed(futures):
            element, result = future.result()
            results[element] = result
    
    return results


def iterative_image_discovery(
    topic: str,
    subject: str,
    elements: list,
    language: str = "en",
    max_retries: int = None,
    debug: bool = False
) -> dict:
    """
    Main orchestration function for iterative Gemini-grounded image discovery.
    
    Loop:
    1. Ask Gemini (grounded) for URL patterns
    2. For each pattern, try ALL pending elements in parallel
    3. Track successful/pending elements
    4. Repeat with pending elements until max_retries or all found
    
    Args:
        topic: The overall topic
        subject: The interest/category
        elements: List of element names
        language: Language code for Wikipedia fallback
        max_retries: Max Gemini discovery calls (default: MAX_SOURCE_DISCOVERY_RETRIES)
        debug: Enable verbose logging
    
    Returns: {element_name: {"data": bytes, "mime": str, "url": str, "source": str} or None}
    """
    if max_retries is None:
        max_retries = MAX_SOURCE_DISCOVERY_RETRIES
    
    all_results = {}
    pending_elements = set(elements)
    tried_patterns = []
    
    # TIER 0: Wikipedia API (efficient first pass)
    # Uses simple element names directly (no Gemini disambiguation - simpler names work better)
    print(f"    ⚡ Tier 0: Wikipedia API Batch ({len(pending_elements)} items)...")
    wiki_results = fetch_wikipedia_images_batch(
        items=list(pending_elements),
        wiki_terms_map=None,  # Use simple names, not Gemini-generated ones
        lang=language[:2] if len(language) >= 2 else "en",
        debug=debug
    )
    
    wiki_found = 0
    for item, result in wiki_results.items():
        if result:
            all_results[item] = result
            pending_elements.discard(item)
            wiki_found += 1
    
    print(f"    ✅ Wikipedia: {wiki_found}/{len(elements)} found. Remaining: {len(pending_elements)}")
    
    if not pending_elements:
        return all_results
    
    # TIER 1+: Iterative Gemini-Grounded Discovery
    for attempt in range(1, max_retries + 1):
        if not pending_elements:
            break
        
        print(f"\n    🔍 Discovery attempt {attempt}/{max_retries} ({len(pending_elements)} pending)...")
        
        # Ask Gemini for new patterns
        new_patterns = discover_image_source_patterns(
            topic=topic,
            subject=subject,
            elements=list(pending_elements)[:10],  # Sample for context
            already_tried_patterns=tried_patterns,
            debug=debug
        )
        
        if not new_patterns:
            print(f"       ⚠️ No new patterns discovered")
            continue
        
        print(f"       📋 Found {len(new_patterns)} new patterns to try")
        
        # Try each pattern across all pending elements
        for pattern in new_patterns:
            if not pending_elements:
                break
            
            tried_patterns.append(pattern)
            
            if debug:
                print(f"       → Trying: {pattern}")
            
            # Batch fetch for all pending elements
            pattern_results = fetch_images_from_pattern_batch(
                pattern=pattern,
                elements=list(pending_elements),
                spacing="_",
                debug=debug
            )
            
            found_this_pattern = 0
            for item, result in pattern_results.items():
                if result and item in pending_elements:
                    all_results[item] = result
                    pending_elements.discard(item)
                    found_this_pattern += 1
            
            if found_this_pattern > 0:
                print(f"       ✅ Pattern found {found_this_pattern} images. Remaining: {len(pending_elements)}")
        
        # PLACEHOLDER DETECTION after each attempt
        # Check for duplicate images that indicate placeholders
        if all_results:
            hash_to_items = defaultdict(list)
            for item, result in all_results.items():
                if result and result.get("data"):
                    md5_hash = hashlib.md5(result["data"]).hexdigest()
                    hash_to_items[md5_hash].append(item)
            
            for md5, items_list in hash_to_items.items():
                if len(items_list) > 2:
                    print(f"       ⚠️ Placeholder detected (hash={md5[:8]}...) affecting {len(items_list)} items")
                    for bad_item in items_list:
                        # Remove from results and add back to pending
                        if bad_item in all_results:
                            del all_results[bad_item]
                        pending_elements.add(bad_item)
        
        if pending_elements:
            print(f"    📊 After attempt {attempt}: {len(elements) - len(pending_elements)}/{len(elements)} found")
    
    # ---------------------------------------------------------
    # TIER 2: GOOGLE SEARCH FALLBACK (for remaining items)
    # ---------------------------------------------------------
    if pending_elements:
        print(f"\n    🔎 Tier 2: Google Search fallback for {len(pending_elements)} remaining items...")
        
        # Generate negative search terms ONLY for items that need Google Search
        print(f"       🔍 Generating negative search terms...")
        negative_terms_map = generate_negative_search_terms(topic, subject, list(pending_elements))
        
        def search_single_item(item: str) -> tuple:
            """Search for a single item via Google Custom Search with negative terms."""
            neg_terms = negative_terms_map.get(item, "")
            neg_suffix = f" {neg_terms}" if neg_terms else ""
            
            queries = [
                f'"{item}" "{subject}" official wiki{neg_suffix}',
                f'"{item}" "{topic}" image{neg_suffix}',
                f'{item} {subject}{neg_suffix}',
            ]
            
            for query in queries:
                try:
                    results = execute_google_search(query, num=10)
                    if not results:
                        continue
                    
                    # Try to download the first valid image
                    for res in results[:5]:
                        url = res.get("link")
                        if not url:
                            continue
                        try:
                            resp = requests.get(url, headers=HEADERS, timeout=8)
                            if resp.status_code == 200:
                                ctype = resp.headers.get("Content-Type", "").lower()
                                if ("image" in ctype or "octet-stream" in ctype) and len(resp.content) > 3000:
                                    return (item, {
                                        "data": resp.content,
                                        "mime": ctype.split(";")[0],
                                        "url": url,
                                        "source": f"Google Search: {query[:50]}"
                                    })
                        except:
                            continue
                except:
                    continue
            
            return (item, None)
        
        # Parallel search for all pending items
        with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_THREADS) as executor:
            futures = [executor.submit(search_single_item, item) for item in list(pending_elements)]
            
            google_found = 0
            for future in concurrent.futures.as_completed(futures):
                item, result = future.result()
                if result:
                    all_results[item] = result
                    pending_elements.discard(item)
                    google_found += 1
                    if debug:
                        print(f"       ✅ {item}")
            
            print(f"    ✅ Google Search found {google_found} images. Remaining: {len(pending_elements)}")
    
    # Final summary
    if pending_elements:
        print(f"\n    ⚠️ Could not find images for {len(pending_elements)} elements after all attempts")
    else:
        print(f"\n    ✅ All {len(elements)} images found!")
    
    return all_results


# ==============================================================================
# BATCH & PARALLEL FUNCTIONS
# ==============================================================================

def execute_google_search(query: str, num: int = 10, lang: str = None) -> list:
    """Execute Google Custom Search (supports up to 20 results via pagination)."""
    if not GOOGLE_API_KEY or not GOOGLE_CX:
        return []
    
    all_items = []
    
    MAX_PAGES = 3 # Up to 30 results
    
    start_indices = range(1, num + 1, 10)
    
    for start in start_indices:
        if len(all_items) >= num:
            break
            
        try:
            params = {
                "q": query,
                "cx": GOOGLE_CX,
                "key": GOOGLE_API_KEY,
                "searchType": "image",
                "num": 10, 
                "start": start,
                "safe": "active",
            }
            
            # Add language restriction if specified
            if lang:
                params["lr"] = f"lang_{lang}"  # e.g., "lang_en", "lang_fr"
                params["hl"] = lang  # Interface language

            res = requests.get(
                "https://www.googleapis.com/customsearch/v1",
                params=params, 
                timeout=10
            ).json()
            
            if "items" in res:
                all_items.extend(res["items"])
            else:
                break
                
        except Exception:
            break
        
    return all_items[:num]

def execute_google_search_advanced(query: str, num: int = 10, recent: bool = False) -> list:
    """Execute Google Custom Search with options."""
    if not GOOGLE_API_KEY or not GOOGLE_CX:
        return []
    
    all_items = []
    MAX_PAGES = 3 
    start_indices = range(1, num + 1, 10)
    
    for start in start_indices:
        if len(all_items) >= num:
            break
            
        try:
            params = {
                "q": query,
                "cx": GOOGLE_CX,
                "key": GOOGLE_API_KEY,
                "searchType": "image",
                "num": 10, 
                "start": start,
                "safe": "active",
            }
            if recent:
                params["dateRestrict"] = "y2" # Last 2 years
            
            res = requests.get(
                "https://www.googleapis.com/customsearch/v1",
                params=params, 
                timeout=10
            ).json()
            
            if "items" in res:
                all_items.extend(res["items"])
            else:
                break
        except Exception:
            break
    
    return all_items[:num]

def batch_select_images_with_gemini(topic: str, subject: str, items_and_results: dict) -> dict:
    """
    Send a BATCH of items and their search results to Gemini.
    items_and_results: { "ItemName": [Result1, Result2, ...], ... }
    Returns: { "ItemName": selected_url_or_None, ... }
    """
    if not gemini_client or not items_and_results:
        return {}

    # Build a compact but rich prompt
    prompt_lines = [
        f"You are a STRICT image curator for a '{topic}' ({subject}) quiz.",
        "Task: Pick the BEST OFFICIAL image index for each item.",
        "UNIFORMITY STRATEGY: First, scan the results to identify the dominant official source (e.g. a specific fandom wiki or official site).",
        "Then, PREFER that source for ALL items to ensure visual consistency.",
        "Criteria:",
        "1. MUST be OFFICIAL art (render, sprite, key art, in-game screenshot if clean).",
        "2. REJECT fan art, deviantart, pinterest, sketches, memes, cosplay.",
        "3. PREFER the dominant official source found in the batch.",
        "4. Look at the SNIPPET/TITLE for keywords like 'Official', 'Render', 'Sprite'.",
        "Return JSON: { \"Item1\": Index, \"Item2\": Index ... } (-1 if no good image).",
        "\nITEMS:"
    ]

    for item_name, results in items_and_results.items():
        prompt_lines.append(f"\nITEM: {item_name}")
        for i, res in enumerate(results): # Process all passed results
            title = res.get('title', 'No Title')
            link = res.get('link', '')
            display_link = res.get('displayLink', '')
            snippet = res.get('snippet', '').replace('\n', ' ')
            
            # Helper for AI: check if it looks like a wiki
            source_hint = "Unknown"
            if "wiki" in display_link or "fandom" in display_link or "ign.com" in display_link:
                source_hint = "WIKI/OFFICIAL?"
            elif "deviantart" in display_link or "pinterest" in display_link:
                source_hint = "FANART SITE"
                
            prompt_lines.append(f"  {i}. [{source_hint}] {title} | Source: {display_link} | Snippet: {snippet[:100]}...")

    prompt = "\n".join(prompt_lines)

    config = types.GenerateContentConfig(response_mime_type="application/json")
    selections = safe_generate_json(prompt, config=config)
    if not selections:
        return {}
        
    # Map back to URLs
    final_urls = {}
    for item_name, results in items_and_results.items():
        idx = selections.get(item_name, -1)
        if isinstance(idx, int) and 0 <= idx < len(results):
            final_urls[item_name] = results[idx].get("link")
        else:
            final_urls[item_name] = None
    
    return final_urls

def select_image_with_vision(element: str, interest: str, topic: str, search_results: list, debug: bool = False) -> dict:
    """
    Use Gemini Vision to select the best image for a single element.
    Downloads up to 8 images and asks Vision which is most suited.
    
    Args:
        element: The element name (e.g., "Smile Empty Soul")
        interest: The interest/category (e.g., "nu-metal")
        topic: The overall topic (e.g., "Important music trends")
        search_results: List of search result dicts with "link" key
        debug: If True, print debug info
    
    Returns: {
        "data": bytes or None,
        "mime": str,
        "selected_index": int,  # Which image was selected (0-7)
        "improved": bool  # True if Vision picked something other than index 0
    }
    """
    if not gemini_client or not search_results:
        return {"data": None, "mime": None, "selected_index": -1, "improved": False}
    
    # Filter out pinterest/deviantart
    filtered = [r for r in search_results if "pinterest" not in r.get("link", "") and "deviantart" not in r.get("link", "")]
    if not filtered:
        filtered = search_results
    
    # Take up to 8 candidates
    candidates = filtered[:IMAGES_PER_SEARCH]
    
    # Download images to memory
    downloaded = []  # List of {"data": bytes, "mime": str, "source": str}
    
    for res in candidates:
        url = res.get("link")
        if not url:
            continue
        try:
            resp = requests.get(url, headers=HEADERS, timeout=5)
            if resp.status_code != 200:
                continue
            
            ctype = resp.headers.get("Content-Type", "").lower()
            if "image" not in ctype and "application/octet-stream" not in ctype:
                continue
            
            # Detect MIME type
            mime = ctype.split(";")[0]
            data = resp.content
            
            if mime == "application/octet-stream":
                if data[:8] == b'\x89PNG\r\n\x1a\n':
                    mime = "image/png"
                elif data[:2] == b'\xff\xd8':
                    mime = "image/jpeg"
                elif data[:6] in (b'GIF87a', b'GIF89a'):
                    mime = "image/gif"
                elif data[:4] == b'RIFF' and data[8:12] == b'WEBP':
                    mime = "image/webp"
                else:
                    continue  # Skip unknown
            
            if mime == "image/jpg":
                mime = "image/jpeg"
            
            # Skip GIFs - Gemini Vision doesn't support them
            if mime == "image/gif":
                continue
            
            if len(data) < 3000:  # Skip tiny images
                continue
                
            downloaded.append({
                "data": data,
                "mime": mime,
                "source": res.get("displayLink", "Unknown")
            })
            
        except Exception as e:
            if debug:
                print(f"          [Vision DL] {element}: {e}")
            continue
    
    if not downloaded:
        return {"data": None, "mime": None, "selected_index": -1, "improved": False}
    
    # Default fallback is index 0
    fallback = downloaded[0]
    
    if len(downloaded) == 1:
        # Only one image, no need for Vision
        return {"data": fallback["data"], "mime": fallback["mime"], "selected_index": 0, "improved": False}
    
    # Build Vision prompt with images
    contents = []
    
    prompt = f'Which image is most suited to represent "{element}" on the topic of "{interest}", in context of "{topic}"?\n\n'
    prompt += "Images are numbered 0 to " + str(len(downloaded) - 1) + ".\n"
    prompt += "Reply with ONLY the number (0-" + str(len(downloaded) - 1) + ") of the best image.\n"
    prompt += "If none are suitable, reply with -1.\n\n"
    
    contents.append(prompt)
    
    for i, img in enumerate(downloaded):
        contents.append(f"\n[Image {i}] (Source: {img['source']}):\n")
        try:
            contents.append(types.Part.from_bytes(data=img["data"], mime_type=img["mime"]))
        except Exception as e:
            if debug:
                print(f"          [Vision] Error adding image {i}: {e}")
            contents.append("(Image Error)")
    
    # Call Gemini Vision
    try:
        response = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(response_mime_type="text/plain")
        )
        
        text = response.text.strip()
        
        # Parse the response - should be just a number
        try:
            selected_index = int(text)
        except ValueError:
            # Try to extract number from response
            import re
            match = re.search(r'-?\d+', text)
            if match:
                selected_index = int(match.group())
            else:
                selected_index = 0  # Default to first
        
        # Validate index
        if selected_index < 0 or selected_index >= len(downloaded):
            selected_index = 0  # Fallback to first if invalid or rejected
        
        improved = (selected_index != 0)
        selected = downloaded[selected_index]
        
        return {
            "data": selected["data"],
            "mime": selected["mime"],
            "selected_index": selected_index,
            "improved": improved
        }
        
    except Exception as e:
        if debug:
            print(f"          [Vision] Error: {e}")
        # Return fallback
        return {"data": fallback["data"], "mime": fallback["mime"], "selected_index": 0, "improved": False}


def batch_select_images_with_vision_global(topic: str, batch_data: dict) -> dict:
    """
    Downloads candidates for MULTIPLE items in memory, then sends ONE Prompt to Gemini Vision.
    batch_data: { "ItemName": [Result1, Result2, ...], ... }
    Returns: { "ItemName": { "url": str, "data": bytes, "mime": str } or None }
    """
    if not gemini_client or not batch_data:
        return {}
        
    print(f"       👁️  Batch Vision: Preparing {len(batch_data)} items...", end=" ", flush=True)

    # 1. Flatten candidates and download (Limit Top 3)
    items_candidates = {} 
    all_downloads_flat = [] 
    
    for item_name, results in batch_data.items():
        filtered = [c for c in results if "pinterest" not in c.get("link", "") and "deviantart" not in c.get("link", "")]
        if not filtered: filtered = results
        # We take top 10 from the AI Text Ranked list to ensure we find 3 good ones
        top_candidates = filtered[:10]
        
        items_candidates[item_name] = []
        for i, res in enumerate(top_candidates):
            # Unique ID for download tracker
            safe_item = sanitize_filename(item_name).replace(" ", "")
            uid = f"{safe_item}_{i}"
            all_downloads_flat.append({
                "url": res.get("link"),
                "source": res.get("displayLink", "Unknown"), 
                "uid": uid
            })

    # Parallel Download to Memory
    downloaded_map = {} 
    def fetch_mem(entry):
        try:
            resp = requests.get(entry["url"], headers=HEADERS, timeout=5)
            if resp.status_code == 200:
                ctype = resp.headers.get("Content-Type", "").lower()
                if "image" in ctype or "application/octet-stream" in ctype:
                    # Detect actual MIME type from content if octet-stream
                    mime = ctype.split(";")[0]
                    if mime == "application/octet-stream":
                        # Detect from magic bytes
                        data = resp.content
                        if data[:8] == b'\x89PNG\r\n\x1a\n':
                            mime = "image/png"
                        elif data[:2] == b'\xff\xd8':
                            mime = "image/jpeg"
                        elif data[:6] in (b'GIF87a', b'GIF89a'):
                            mime = "image/gif"
                        elif data[:4] == b'RIFF' and data[8:12] == b'WEBP':
                            mime = "image/webp"
                        else:
                            # Skip unknown binary - Vision can't handle it
                            return None
                    # Normalize MIME type (Gemini requires image/jpeg, not image/jpg)
                    if mime == "image/jpg":
                        mime = "image/jpeg"
                    # Skip GIFs - Gemini Vision doesn't support them
                    if mime == "image/gif":
                        return None
                    return entry["uid"], resp.content, mime, entry["source"]
        except:
            pass
        return None

    with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_THREADS) as executor:
        futures = [executor.submit(fetch_mem, e) for e in all_downloads_flat]
        for f in concurrent.futures.as_completed(futures):
            res = f.result()
            if res:
                uid, data, mime, src = res
                downloaded_map[uid] = {"data": data, "mime": mime, "source": src}

    # 2. Build ONE Prompt with IMAGES interleaved
    contents = []
    
    # We will build a list of items to ensure the model knows the exact keys
    item_keys_str = ", ".join([f'"{k}"' for k in batch_data.keys()])

    prompt_intro = [
        f"You are an expert Art Director curating images for a '{topic}' quiz game.",
        f"Task: Review the candidate images below for {len(batch_data)} different items.",
        "Select the SINGLE BEST option (0, 1, or 2) for each item.",
        "",
        "CRITERIA:",
        "1. CORRECTNESS: Must be the specific subject mentioned.",
        "2. STYLE: Prefer Official Art / Renders / clean Sprites.",
        "3. SOURCE CREDIBILITY: Trust official Wikis/Sites over random blogs.",
        "4. BACKGROUND: Prefer Transparent, White, or Simple backgrounds.",
        "5. REJECT: Fan art, bad crops, complex scenes, or 'in-use' action shots.",
        "",
        "OUTPUT FORMAT:",
        "Return a raw JSON object mapping Item Name -> Selected Index.",
        "Example: { \"Item A\": 0, \"Item B\": -1 } (Use -1 if all options are bad).",
        f"REQUIRED KEYS: {item_keys_str}",
        ""
    ]
    contents.append("\n".join(prompt_intro))

    valid_items_count = 0
    items_with_candidates = {} 
    
    # Pre-fill final_map with the "Best Text Match" (Index 0) as a default fallback
    # This ensures that even if Vision crashes, we return the cached image.
    final_map = {}

    for item_name in batch_data.keys():
        safe_item = sanitize_filename(item_name).replace(" ", "")
        items_with_candidates[item_name] = {}
        found_count = 0
        
        # Default: None
        final_map[item_name] = None
        
        contents.append(f"\n\n--- TARGET: {item_name} ---")
        
        for i in range(10): 
            if found_count >= 3:
                break
                
            uid = f"{safe_item}_{i}"
            if uid in downloaded_map:
                d = downloaded_map[uid]
                
                # Setup Fallback: If this is the FIRST valid image (Index 0 for Vision),
                # we treat it as our "Safety Net" image.
                if found_count == 0:
                     final_map[item_name] = {
                        "data": d["data"],
                        "mime": d["mime"],
                        "url": "vision_blob_fallback" 
                     }
                
                contents.append(f"\n[Option {found_count}] (Source: {d.get('source', 'Unknown')}):")
                try:
                    contents.append(types.Part.from_bytes(data=d['data'], mime_type=d['mime']))
                    items_with_candidates[item_name][found_count] = uid
                    found_count += 1
                except:
                    contents.append("(Image Error)")
        
        if found_count > 0:
            valid_items_count += 1

    if valid_items_count == 0:
        return final_map # Returns whatever defaults we have (probably empty if no downloads)

    # 3. Call Gemini
    print(f"Sending {valid_items_count} items to Vision...", end=" ", flush=True)
    
    try:
        response = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(response_mime_type="application/json")
        )
        
        text = response.text.strip()
        if text.startswith("```"):
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:]
        text = text.strip()
        
        result_json = json.loads(text)
        
        # Apply Vision Decisions (only if result is a dict)
        if not isinstance(result_json, dict):
            print(f"⚠️ Vision returned unexpected type: {type(result_json)}")
            return final_map
            
        for item_name, idx_val in result_json.items():
            try:
                idx = int(idx_val)
            except:
                idx = -1
            
            # If Vision picked something specific (and valid)
            if item_name in items_with_candidates and idx in items_with_candidates[item_name]:
                uid = items_with_candidates[item_name][idx]
                if uid in downloaded_map:
                    # Overwrite the fallback with the Best Choice
                    d = downloaded_map[uid]
                    final_map[item_name] = {
                        "data": d["data"],
                        "mime": d["mime"],
                        "url": "vision_blob" 
                    }
            elif idx == -1:
                # Vision explicitly rejected it. 
                # We KEEP the fallback (from the loop above).
                # Optional: Print a warning?
                # print(f"Vision rejected {item_name}, keeping Text Best.")
                pass
                
    except Exception as e:
        print(f"❌ Batch Vision Error: {e} (Using Fallbacks)")
        # We don't return empty, we return final_map which has the Fallbacks!
        
    return final_map

# Robust Search Logic
def perform_robust_search(topic: str, subject: str, value: str, language: str) -> list:
    """
    Run 3 concurrent Google Searches for a single item to get a diverse candidate pool.
    Queries:
    1. Official: "{topic} {subject} {value} official"
    2. Wiki:     "{topic} {subject} {value} wiki"
    3. Render:   "{topic} {value} official render"
    """
def select_top_candidates_with_gemini(topic: str, subject: str, item_name: str, candidates: list) -> list:
    """
    Uses Gemini (Text) to rank and select the Top 5 MOST RELEVANT candidates.
    """
    if not candidates or not gemini_client:
        return candidates[:5]

    # Deduplicate first by link
    unique_cands = {}
    for c in candidates:
        if c.get("link") and c.get("link") not in unique_cands:
            unique_cands[c["link"]] = c
    
    candidates = list(unique_cands.values())
    if len(candidates) <= 5:
        return candidates

    # Build Prompt - RELEVANCE FIRST
    prompt_lines = [
        f"You are selecting images for a '{topic}' quiz about {subject}.",
        f"Find the Top 5 MOST RELEVANT images for: '{item_name}'",
        "",
        "STRICT CRITERIA:",
        f"1. MUST be an image OF '{item_name}' from '{topic}' - reject anything else",
        "2. Prefer official wikis, fandom sites, official game/media sites",
        "3. Prefer clean renders, sprites, or portraits over screenshots",
        "4. REJECT fan art, DeviantArt, Pinterest, cosplay, memes",
        "",
        "CANDIDATES:",
    ]
    
    for i, c in enumerate(candidates):
        title = c.get("title", "")[:80].replace("\n", " ")
        source = c.get("displayLink", "Unknown")
        prompt_lines.append(f"[{i}] {title} | {source}")

    prompt_lines.append("\nReturn JSON: [index1, index2, index3, index4, index5] (best first)")

    try:
        response = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents="\n".join(prompt_lines),
            config=types.GenerateContentConfig(response_mime_type="application/json")
        )
        
        indices = json.loads(response.text)
        if isinstance(indices, list):
            selected = []
            for idx in indices:
                if isinstance(idx, int) and 0 <= idx < len(candidates):
                    selected.append(candidates[idx])
            if selected:
                return selected[:5]
                
    except Exception as e:
        print(f"    ⚠️ Ranking Error: {e}")
        
    return candidates[:5]

def perform_robust_search(topic: str, subject: str, value: str, language: str, negative_terms: str = "") -> dict:
    """
    Focused SINGLE search prioritizing relevance.
    Includes a DUAL-LAYER FALLBACK:
    1. First try: "{topic} {value} official wiki" (Strict & High Quality)
    2. Fallback:  "{topic} {value}" (Broad & Catch-all) - only if first search gets 0 results.
    """
    
    # Add negative terms if provided (for disambiguation)
    # Format negatives with quotes for compound terms
    neg_suffix = ""
    if negative_terms:
        formatted_negatives = []
        for part in negative_terms.split("-"):
            part = part.strip()
            if part:
                formatted_negatives.append(f'-"{part}"')
        neg_suffix = " " + " ".join(formatted_negatives) if formatted_negatives else ""
    
    # 1. PRIMARY QUERY (Strict) - Uses quoted phrases like direct mode
    query_primary = f'"{value}" "{subject}" official wiki{neg_suffix}'
    
    all_results = []
    try:
        results = execute_google_search_advanced(query_primary, 10, recent=False)
        if results:
            all_results = results
    except Exception as e:
        print(f"Search failed: {e}")
        pass
    
    # 2. FALLBACK QUERY (Broad) - If primary failed completely
    if not all_results:
        # print(f"    ⚠️ Strict search empty for '{value}', trying fallback...")
        query_fallback = f'"{value}" "{subject}"{neg_suffix}'
        try:
             results = execute_google_search_advanced(query_fallback, 10, recent=False)
             if results:
                 all_results = results
        except:
             pass
    
    if not all_results:
        print(f"    ⚠️ No results for '{value}'")
        return {"candidates": [], "cached_image": None}

    # Deduplicate by URL
    seen_urls = set()
    unique_results = []
    for r in all_results:
        url = r.get("link", "")
        if url and url not in seen_urls:
            seen_urls.add(url)
            unique_results.append(r)
    
    # AI Ranking - focused on relevance
    top_candidates = select_top_candidates_with_gemini(topic, subject, value, unique_results)
    if not top_candidates:
        top_candidates = unique_results[:5]  # Keep only 5
    
    # Cache the best image immediately
    cached_image = None
    for candidate in top_candidates[:5]:
        url = candidate.get("link")
        if not url:
            continue
        try:
            resp = requests.get(url, headers=HEADERS, timeout=8)
            if resp.status_code == 200:
                ctype = resp.headers.get("Content-Type", "").lower()
                if ("image" in ctype or "octet-stream" in ctype) and len(resp.content) > 1000:
                    cached_image = {"data": resp.content, "mime": ctype.split(";")[0]}
                    break
        except:
            continue
    
    return {"candidates": top_candidates, "cached_image": cached_image}

def process_subject_batch(topic: str, subject: dict, language: str = "en", use_vision: bool = False, wiki_patterns: list = None, wiki_spacing: str = "_", force_reload: bool = False, debug: bool = False) -> dict:
    """
    Process values in a Multi-Tier pass (Direct Wiki Patterns -> Single Search -> Fallback Search).
    Returns stats: {"subject": str, "total": int, "direct": int, "search": int, "not_found": list}
    """
    subject_name = subject["name"]
    print(f"\n📂 Processing Subject: {subject_name}")
    
    # Stats tracking
    stats = {"subject": subject_name, "total": 0, "direct": 0, "search": 0, "existing": 0, "not_found": []}
    
    # Early skip check: if folder already has images and not force_reload
    folder_name = sanitize_filename(subject_name).lower().replace(" ", "-")
    topic_folder = sanitize_filename(topic).lower().replace(" ", "-")
    dest_dir = OUTPUT_BASE / language / topic_folder / folder_name
    
    if not force_reload and dest_dir.exists():
        existing_images = list(dest_dir.glob("*.png"))
        valid_images = [f for f in existing_images if f.stat().st_size > 10_000]
        if len(valid_images) >= MIN_VALUES:
            print(f"    ⏩ Skipping: {len(valid_images)} images already exist (use --force-reload to re-download)")
            stats["total"] = len(valid_images)
            stats["existing"] = len(valid_images)
            return stats
    
    if wiki_patterns:
        print(f"    🔗 Wiki Patterns: {', '.join(wiki_patterns)}")
    else:
        print("    🔗 Wiki Patterns: None")
    
    result = get_exhaustive_list(topic, subject, language)
    values = result.get("list_values", [])
    
    if not values:
        print(f"    ❌ No values found")
        return stats
    
    # Trim/Validate
    if len(values) < MIN_VALUES:
        print(f"    ⏭️ Skipping: {len(values)} items (< {MIN_VALUES})")
        return stats
    if len(values) > MAX_VALUES:
        print(f"    ✂️ Trimming {len(values)} -> {MAX_VALUES}")
        values = values[:MAX_VALUES]
    
    stats["total"] = len(values)

    # Output Dir (already computed above for early skip check)
    ensure_dir(dest_dir)

    # State tracking
    pending_items = set(values)
    successful_items = set()
    
    # Check existing files
    for val in values:
        target = dest_dir / f"{sanitize_filename(val)}.png"
        if target.exists() and target.stat().st_size > 10_000:
            pending_items.remove(val)
            successful_items.add(val)
    
    if not pending_items:
        print(f"    ✅ All {len(values)} items already exist.")
        stats["existing"] = len(values)
        return stats

    # ---------------------------------------------------------
    # NEW: ITERATIVE GEMINI-GROUNDED IMAGE DISCOVERY
    # ---------------------------------------------------------
    # Uses Wikipedia API as fast first pass (Tier 0), then
    # iteratively discovers URL patterns via Gemini grounding
    # and tries each pattern across all pending elements.
    # ---------------------------------------------------------
    
    print(f"\n    🚀 Starting iterative image discovery for {len(pending_items)} items...")
    
    discovered_images = iterative_image_discovery(
        topic=topic,
        subject=subject_name,
        elements=list(pending_items),
        language=language,
        max_retries=MAX_SOURCE_DISCOVERY_RETRIES,
        debug=debug
    )
    
    # Save discovered images to disk
    saved_count = 0
    for item, result in discovered_images.items():
        if result and result.get("data"):
            target = dest_dir / f"{sanitize_filename(item)}.png"
            try:
                with open(target, 'wb') as f:
                    f.write(result["data"])
                successful_items.add(item)
                pending_items.discard(item) if isinstance(pending_items, set) else None
                saved_count += 1
                
                # Track source for stats
                source = result.get("source", "")
                if "Wikipedia" in source:
                    stats["direct"] += 1
                else:
                    stats["search"] += 1
            except Exception as e:
                if debug:
                    print(f"       ❌ Failed to save {item}: {e}")
    
    print(f"    💾 Saved {saved_count} images to disk")
    
    # ------------------------------------------------------------------
    # PLACEHOLDER DETECTION (Duplicate Hash Check)
    # ------------------------------------------------------------------
    hash_counts = defaultdict(int)
    hash_to_items = defaultdict(list)
    
    for item in successful_items:
        target = dest_dir / f"{sanitize_filename(item)}.png"
        if target.exists():
            data = target.read_bytes()
            md5_hash = hashlib.md5(data).hexdigest()
            hash_counts[md5_hash] += 1
            hash_to_items[md5_hash].append(item)
    
    # Identify placeholders (threshold > 2 duplicates)
    placeholders_removed = 0
    for md5, items_list in hash_to_items.items():
        if len(items_list) > 2:
            print(f"    ⚠️ Detected placeholder (hash={md5[:8]}...) used for {len(items_list)} items. Removing...")
            for bad_item in items_list:
                if bad_item in successful_items:
                    successful_items.remove(bad_item)
                target = dest_dir / f"{sanitize_filename(bad_item)}.png"
                try:
                    if target.exists():
                        target.unlink()
                except:
                    pass
                placeholders_removed += 1
    
    if placeholders_removed > 0:
        print(f"    ♻️ Removed {placeholders_removed} placeholder images")
        
        # Run Google Search fallback for items that had placeholders removed
        # (This is a safety net - most placeholders are caught inside iterative_image_discovery)
        items_needing_search = [v for v in values if v not in successful_items]
        if items_needing_search:
            print(f"\n    🔎 Google Search fallback for {len(items_needing_search)} items with placeholders...")
            
            # Generate negative search terms for disambiguation
            print(f"       🔍 Generating negative search terms...")
            negative_terms_map = generate_negative_search_terms(topic, subject_name, items_needing_search)
            
            def search_single_item(item: str) -> tuple:
                """Search for a single item via Google Custom Search with negative terms."""
                neg_terms = negative_terms_map.get(item, "")
                neg_suffix = f" {neg_terms}" if neg_terms else ""
                
                queries = [
                    f'"{item}" "{subject_name}" official wiki{neg_suffix}',
                    f'"{item}" "{topic}" image{neg_suffix}',
                    f'{item} {subject_name}{neg_suffix}',
                ]
                
                for query in queries:
                    try:
                        results = execute_google_search(query, num=10)
                        if not results:
                            continue
                        
                        # Try to download the first valid image
                        for res in results[:5]:
                            url = res.get("link")
                            if not url:
                                continue
                            try:
                                resp = requests.get(url, headers=HEADERS, timeout=8)
                                if resp.status_code == 200:
                                    ctype = resp.headers.get("Content-Type", "").lower()
                                    if ("image" in ctype or "octet-stream" in ctype) and len(resp.content) > 3000:
                                        return (item, resp.content, ctype.split(";")[0])
                            except:
                                continue
                    except:
                        continue
                
                return (item, None, None)
            
            # Parallel search for all items
            with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_THREADS) as executor:
                futures = [executor.submit(search_single_item, item) for item in items_needing_search]
                
                google_found = 0
                for future in concurrent.futures.as_completed(futures):
                    item, data, mime = future.result()
                    if data:
                        target = dest_dir / f"{sanitize_filename(item)}.png"
                        try:
                            with open(target, 'wb') as f:
                                f.write(data)
                            successful_items.add(item)
                            google_found += 1
                            stats["search"] += 1
                        except:
                            pass
                
                print(f"    ✅ Google Search found {google_found}/{len(items_needing_search)} images")

    # Update stats
    stats["not_found"] = [v for v in values if v not in successful_items]
    
    # Final Report
    print(f"\n    🏁 {subject_name} Completed: {len(successful_items)}/{len(values)} images ready.")
    return stats

# ==============================================================================
# MAIN
# ==============================================================================

def process_topic(topic: str, force_reload: bool = False, use_vision: bool = False, debug: bool = False) -> list:
    """Returns list of stats dicts for each subject."""
    print(f"\n📌 Processing: {topic}")
    all_stats = []
    
    if force_reload:
        print(f"    ♻️ Force reload active: cleaning up existing data...")
        topic_folder = sanitize_filename(topic).lower().replace(" ", "-")
        if OUTPUT_BASE.exists():
            for lang_dir in OUTPUT_BASE.iterdir():
                if lang_dir.is_dir():
                    target_dir = lang_dir / topic_folder
                    if target_dir.exists():
                        shutil.rmtree(target_dir)

    print(f"\n🔦 Discovering subjects...")
    discovery = discover_subjects(topic)
    subjects = discovery.get("subjects", [])
    language = discovery.get("main_language", "en")
    
    if not subjects:
        print(f"    ❌ No subjects discovered")
        return all_stats
    
    print(f"    🌐 Main language: {language}")
    print(f"    ✨ Found {len(subjects)} subjects of interest")
    # Extract config
    # Now supports a LIST of patterns
    wiki_patterns = discovery.get("direct_url_patterns", [])
    # Backward compatibility if AI returns old key
    if not wiki_patterns and discovery.get("wiki_url_pattern"):
        wiki_patterns = [discovery.get("wiki_url_pattern")]
        
    wiki_spacing = discovery.get("wiki_spacing", "_")

    # Parallel Subject Processing
    print(f"    🚀 Launching parallel processing for {len(subjects)} subjects...")
    with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_THREADS) as executor:
        futures = [
            executor.submit(
                process_subject_batch, 
                topic, 
                subject, 
                language, 
                use_vision, 
                wiki_patterns, 
                wiki_spacing, 
                force_reload,
                debug
            ) 
            for subject in subjects
        ]
        
        for future in concurrent.futures.as_completed(futures):
            try:
                result = future.result()
                if result:
                    all_stats.append(result)
            except Exception as e:
                print(f"    ❌ Subject Error: {e}")
    
    return all_stats

def process_interest(interest: str, topic: str, force_reload: bool = False, use_vision: bool = False, language: str = "en", debug: bool = False):
    """
    Process a specific interest/category for a topic without discovery.
    Skips the discover_subjects step and directly fetches values for the interest.
    """
    print(f"\n📌 Processing Interest: {interest} (Topic: {topic})")
    
    if force_reload:
        print(f"    ♻️ Force reload active: cleaning up existing data...")
        topic_folder = sanitize_filename(topic).lower().replace(" ", "-")
        interest_folder = sanitize_filename(interest).lower().replace(" ", "-")
        if OUTPUT_BASE.exists():
            for lang_dir in OUTPUT_BASE.iterdir():
                if lang_dir.is_dir():
                    target_dir = lang_dir / topic_folder / interest_folder
                    if target_dir.exists():
                        shutil.rmtree(target_dir)
    
    # Get wiki patterns from Gemini (quick discovery for patterns only)
    print(f"    🔦 Discovering URL patterns for {topic}...")
    discovery = discover_subjects(topic)
    wiki_patterns = discovery.get("direct_url_patterns", [])
    if not wiki_patterns and discovery.get("wiki_url_pattern"):
        wiki_patterns = [discovery.get("wiki_url_pattern")]
    wiki_spacing = discovery.get("wiki_spacing", "_")
    discovered_language = discovery.get("main_language", language)
    
    print(f"    🔗 Found {len(wiki_patterns)} URL patterns")
    
    # Create a synthetic subject structure
    subject = {
        "name": interest,
        "search_term": interest,
        "estimated_count": 100
    }
    
    # Process the interest as a subject under the topic
    return process_subject_batch(
        topic=topic,
        subject=subject,
        language=discovered_language,
        use_vision=use_vision,
        wiki_patterns=wiki_patterns,
        wiki_spacing=wiki_spacing,
        force_reload=force_reload,
        debug=debug
    )


def print_recap(topic: str, all_stats: list):
    """Print a condensed recap of the processing results."""
    if not all_stats:
        return
    
    print("\n" + "=" * 60)
    print(f"📊 RECAP: {topic}")
    print("=" * 60)
    
    total_items = 0
    total_direct = 0
    total_search = 0
    total_existing = 0
    all_not_found = []
    
    for s in all_stats:
        subject = s.get("subject", "Unknown")
        total = s.get("total", 0)
        direct = s.get("direct", 0)
        search = s.get("search", 0)
        existing = s.get("existing", 0)
        not_found = s.get("not_found", [])
        found = total - len(not_found)
        
        # Condensed line per subject
        print(f"  • {subject}: {found}/{total} | Direct: {direct} | Search: {search} | Existing: {existing}")
        
        total_items += total
        total_direct += direct
        total_search += search
        total_existing += existing
        all_not_found.extend([(subject, item) for item in not_found])
    
    print("-" * 60)
    total_found = total_items - len(all_not_found)
    print(f"  TOTAL: {total_found}/{total_items} | Direct: {total_direct} | Search: {total_search} | Existing: {total_existing}")
    
    if all_not_found:
        print(f"\n❌ NOT FOUND ({len(all_not_found)}):")
        # Group by subject for readability
        by_subject = {}
        for subj, item in all_not_found:
            by_subject.setdefault(subj, []).append(item)
        for subj, items in by_subject.items():
            items_str = ", ".join(items[:10])  # Limit display
            if len(items) > 10:
                items_str += f" ... (+{len(items) - 10} more)"
            print(f"  [{subj}]: {items_str}")
    else:
        print("\n✅ All items found!")
    
    print("=" * 60 + "\n")


def process_elements_debug(topic: str, interest: str, elements: list, language: str = "en", debug: bool = False, use_vision: bool = False) -> dict:
    """
    Process directly provided elements (bypasses Gemini discovery).
    For debugging: fetches images from Wikipedia and Google Search.
    In debug mode, saves ALL found images to debug folder with special naming.
    When use_vision is enabled, uses Gemini Vision to select the best image.
    
    Returns stats dict.
    """
    print(f"\n🔧 Processing Direct Elements: {len(elements)} items")
    print(f"    Topic: {topic}, Interest: {interest}")
    if use_vision:
        print(f"    👁️  Vision mode: ENABLED")
    
    stats = {"subject": interest, "total": len(elements), "direct": 0, "search": 0, "existing": 0, "not_found": []}
    
    # Setup directories
    topic_folder = sanitize_filename(topic).lower().replace(" ", "-")
    interest_folder = sanitize_filename(interest).lower().replace(" ", "-")
    dest_dir = OUTPUT_BASE / language / topic_folder / interest_folder
    debug_dir = OUTPUT_BASE / "debug" / language / topic_folder / interest_folder
    
    ensure_dir(dest_dir)
    if debug:
        ensure_dir(debug_dir)
        print(f"    📁 Debug folder: {debug_dir}")
    
    # Direct mode: use element names as-is for Wikipedia (no Gemini disambiguation)
    wiki_terms_map = {e: e.replace(" ", "_") for e in elements}
    
    # Generate negative search terms for Google Search disambiguation
    negative_terms_map = generate_negative_search_terms(topic, interest, elements)
    
    successful_items = set()
    
    # ---------------------------------------------------------
    # TIER 1: WIKIPEDIA API BATCH FETCH
    # ---------------------------------------------------------
    print(f"\n    ⚡ Fetching from Wikipedia ({len(elements)} items)...")
    
    wiki_results = fetch_wikipedia_images_batch(
        items=elements,
        wiki_terms_map=wiki_terms_map,
        lang=language[:2] if len(language) >= 2 else "en",
        debug=debug
    )
    
    for item, result in wiki_results.items():
        if result:
            # Save normal image
            target = dest_dir / f"{sanitize_filename(item)}.png"
            with open(target, 'wb') as f:
                f.write(result["data"])
            successful_items.add(item)
            stats["direct"] += 1
            print(f"       ✅ Wiki: {item}")
            
            # Save debug image if debug mode
            if debug:
                debug_target = debug_dir / f"w1-{sanitize_filename(item)}.png"
                with open(debug_target, 'wb') as f:
                    f.write(result["data"])
    
    print(f"    ✅ Wikipedia: {len(wiki_results)} images found")
    
    # ---------------------------------------------------------
    # TIER 2: GOOGLE SEARCH (always runs if debug, otherwise only for missing)
    # ---------------------------------------------------------
    items_to_search = elements if debug else [e for e in elements if e not in successful_items]
    
    # Collect search results for vision processing
    search_results_map = {}  # { "Item": [results...] }
    
    if items_to_search:
        print(f"\n    🔎 Searching Google Images ({len(items_to_search)} items)...")
        
        for item in items_to_search:
            # Build properly formatted query
            # Format: "element" "interest" lang -"neg1" -"neg2"
            neg_terms_raw = negative_terms_map.get(item, "")
            
            # Parse and format negative terms: -term or -"compound term"
            formatted_negatives = []
            if neg_terms_raw:
                # Split by - and process each term
                for part in neg_terms_raw.split("-"):
                    part = part.strip()
                    if part:
                        formatted_negatives.append(f'-"{part}"')
            
            neg_str = " ".join(formatted_negatives)
            query = f'"{item}" "{interest}" {neg_str}'.strip()
            
            if debug:
                print(f"       [DEBUG] Query: {query} (lang={language})")
            
            try:
                results = execute_google_search(query, num=IMAGES_PER_SEARCH, lang=language)
            except Exception as e:
                print(f"       ❌ {item}: Search error - {e}")
                continue
            
            if not results:
                print(f"       ❌ {item}: No results")
                if item not in successful_items:
                    stats["not_found"].append(item)
                continue
            
            # Store results for vision processing
            search_results_map[item] = results
            
            # Download and save search results
            saved_count = 0
            first_valid_image = None
            
            for idx, res in enumerate(results):
                url = res.get("link")
                if not url:
                    continue
                
                try:
                    resp = requests.get(url, headers=HEADERS, timeout=8)
                    if resp.status_code != 200:
                        continue
                    
                    ctype = resp.headers.get("Content-Type", "").lower()
                    if "image" not in ctype and "octet-stream" not in ctype:
                        continue
                    
                    if len(resp.content) < 3000:  # Skip tiny images
                        continue
                    
                    # Save to debug folder with sequence naming
                    if debug:
                        debug_target = debug_dir / f"s{saved_count + 1}-{sanitize_filename(item)}.png"
                        with open(debug_target, 'wb') as f:
                            f.write(resp.content)
                    
                    # Keep first valid image for normal save (fallback if vision fails)
                    if first_valid_image is None:
                        first_valid_image = resp.content
                    
                    saved_count += 1
                    
                except Exception as e:
                    if debug:
                        print(f"          [DEBUG] {item} s{idx+1}: {e}")
                    continue
            
            # Save first valid image as normal output (if not already from Wikipedia)
            # This will be overwritten by Vision selection if enabled
            if item not in successful_items and first_valid_image:
                target = dest_dir / f"{sanitize_filename(item)}.png"
                with open(target, 'wb') as f:
                    f.write(first_valid_image)
                successful_items.add(item)
                stats["search"] += 1
            
            if saved_count > 0:
                print(f"       ✅ {item}: {saved_count} images saved" + (" (debug)" if debug else ""))
            else:
                print(f"       ❌ {item}: No valid images")
                if item not in successful_items:
                    stats["not_found"].append(item)
    
    # ---------------------------------------------------------
    # TIER 3: VISION SELECTION (if enabled)
    # ---------------------------------------------------------
    if use_vision and search_results_map:
        print(f"\n    👁️  Vision Selection ({len(search_results_map)} items)...")
        
        vision_improved = 0
        vision_processed = 0
        
        for item in search_results_map.keys():
            results = search_results_map[item]
            
            vision_result = select_image_with_vision(
                element=item,
                interest=interest,
                topic=topic,
                search_results=results,
                debug=debug
            )
            
            if vision_result and vision_result.get("data"):
                target = dest_dir / f"{sanitize_filename(item)}.png"
                try:
                    with open(target, 'wb') as f:
                        f.write(vision_result["data"])
                    
                    vision_processed += 1
                    if vision_result.get("improved"):
                        vision_improved += 1
                    
                    if debug:
                        # Also save vision selection to debug folder
                        debug_target = debug_dir / f"v{vision_result['selected_index']}-{sanitize_filename(item)}.png"
                        with open(debug_target, 'wb') as f:
                            f.write(vision_result["data"])
                        
                    status = f"→{vision_result['selected_index']}" if vision_result.get("improved") else "→0"
                    print(f"       👁️  {item}: {status}")
                    
                except Exception as e:
                    print(f"       ❌ Write err {item}: {e}")
        
        print(f"    ✅ Vision: {vision_processed} processed, {vision_improved} improved (picked non-default)")
    
    # Final stats
    stats["not_found"] = [e for e in elements if e not in successful_items]
    print(f"\n    🏁 Completed: {len(successful_items)}/{len(elements)} items")
    
    return stats

def main():
    print("🚀 Starting Parallel Quiz Data Discovery...")
    
    if not gemini_client or not GOOGLE_API_KEY:
        print("❌ Critical: Keys missing.")
        return

    cli_args = sys.argv[1:]
    force_reload = "--force-reload" in cli_args
    use_vision = "--use-vision" in cli_args
    debug = "--debug" in cli_args
    
    if debug:
        print("🐛 DEBUG MODE ENABLED - verbose wiki fetch logging")
    
    # Parse flags: -i/--interest, -l/--language, -e/--elements
    interests_from_cli = []
    elements_from_cli = []  # Direct element names (bypasses Gemini discovery)
    language = "en"
    topic = None
    
    i = 0
    while i < len(cli_args):
        arg = cli_args[i]
        if arg in ("-i", "--interest") and i + 1 < len(cli_args):
            interests_from_cli.append(cli_args[i + 1])
            i += 2
        elif arg in ("-e", "--elements") and i + 1 < len(cli_args):
            # Elements separated by '/'
            elements_from_cli = [e.strip() for e in cli_args[i + 1].split("/") if e.strip()]
            i += 2
        elif arg in ("-l", "--language") and i + 1 < len(cli_args):
            language = cli_args[i + 1]
            i += 2
        elif not arg.startswith("-"):
            topic = arg  # First positional arg is the topic
            i += 1
        else:
            i += 1
    
    # Validate: interests require a topic
    if interests_from_cli and not topic:
        print("❌ Error: --interest/-i requires a topic.")
        print("Usage: python script.py \"Topic Name\" -i \"Interest1\" -i \"Interest2\" [-l language]")
        return
    
    # Validate: elements require a topic and interest
    if elements_from_cli and (not topic or not interests_from_cli):
        print("❌ Error: --elements/-e requires both a topic and an interest (-i).")
        print("Usage: python script.py \"Topic Name\" -i \"Interest\" -e \"el1/el2/el3\" [--debug]")
        return
    
    all_topic_stats = {}  # {topic: [stats...]}
    
    # Mode 0: Direct elements (bypass Gemini completely)
    if elements_from_cli:
        print(f"\n🔧 Direct Elements Mode: {len(elements_from_cli)} elements")
        print(f"    Elements: {elements_from_cli}")
        all_topic_stats[topic] = []
        for interest in interests_from_cli:
            stats = process_elements_debug(
                topic=topic,
                interest=interest,
                elements=elements_from_cli,
                language=language,
                debug=debug,
                use_vision=use_vision
            )
            if stats:
                all_topic_stats[topic].append(stats)
    
    # Mode 1: Topic + specific interests (skip discovery)
    elif topic and interests_from_cli:
        print(f"\n📌 Processing Topic: {topic} with {len(interests_from_cli)} specified interest(s)")
        all_topic_stats[topic] = []
        for interest in interests_from_cli:
            stats = process_interest(interest, topic=topic, force_reload=force_reload, use_vision=use_vision, language=language, debug=debug)
            if stats:
                all_topic_stats[topic].append(stats)
    
    # Mode 2: Topic only (discover subjects via AI)
    elif topic:
        all_topic_stats[topic] = process_topic(topic, force_reload=force_reload, use_vision=use_vision, debug=debug)
    
    # Mode 3: Use hardcoded TOPICS list
    else:
        for t in TOPICS:
            all_topic_stats[t] = process_topic(t, force_reload=force_reload, use_vision=use_vision, debug=debug)
    
    # Print recap for all processed topics
    for topic_name, stats in all_topic_stats.items():
        print_recap(topic_name, stats)


if __name__ == "__main__":
    main()
