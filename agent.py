import urllib.request
import json
import os

API_KEY = os.get_env("API_KEY")
TAVILY_URL = "https://api.tavily.com/search"

GEMINI_API_KEY = os.get_env("GEMINI_API_KEY")
GEMINI_URL = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key={GEMINI_API_KEY}"

TOPICS = {
    'finance': 'latest finance and global economy news',
    'tech': 'latest technology and software news',
    'ai': 'latest artificial intelligence and machine learning news',
    'geopolitics': 'latest geopolitics and international relations news',
    'investments': 'latest stock market and investing news',
    'mutualfunds': 'latest mutual funds and index funds news'
}

def fetch_tavily_news(query):
    payload = {
        "api_key": API_KEY,
        "query": query,
        "topic": "news",
        "days": 3,
        "max_results": 10
    }
    data = json.dumps(payload).encode('utf-8')
    req = urllib.request.Request(TAVILY_URL, data=data, headers={'Content-Type': 'application/json'})
    
    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            res = json.loads(response.read().decode('utf-8'))
            return res.get('results', [])
    except Exception as e:
        print(f"Error fetching Tavily for '{query}': {e}")
        return []

def generate_summary(category, articles):
    if not articles:
        return ""
    
    text_content = "\n".join([f"- {a['title']}: {a['desc']}" for a in articles[:20]])
    prompt = f"Write a 2-3 sentence executive summary of the following latest news articles for the '{category}' category. Keep it engaging, concise, and professional:\n\n{text_content}"
    
    payload = {
        "contents": [{"parts": [{"text": prompt}]}]
    }
    
    data = json.dumps(payload).encode('utf-8')
    req = urllib.request.Request(GEMINI_URL, data=data, headers={'Content-Type': 'application/json'})
    
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            res = json.loads(response.read().decode('utf-8'))
            return res['candidates'][0]['content']['parts'][0]['text'].strip()
    except Exception as e:
        print(f"Error generating Gemini summary for {category}: {e}")
        return ""

def run_agent(includes=""):
    all_articles = []
    
    inc_query = ""
    if includes:
        incs = [x.strip() for x in includes.split(",") if x.strip()]
        if incs:
            inc_query = " " + " ".join(incs)

    for cat, base_query in TOPICS.items():
        q = base_query + inc_query
        print(f"Agent searching: {q}")
        results = fetch_tavily_news(q)
        
        for r in results:
            all_articles.append({
                "id": r.get("url"),
                "title": r.get("title"),
                "desc": r.get("content", ""),
                "link": r.get("url"),
                "image": r.get("image_url", ""),
                "source": "Tavily Search",
                "date": r.get("published_date", ""),
                "category": cat
            })
            
    # Deduplicate
    seen = set()
    deduped = []
    for a in all_articles:
        if a["id"] not in seen:
            seen.add(a["id"])
            deduped.append(a)
            
    output_path = os.path.join(os.path.dirname(__file__), "news_data.json")
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(deduped, f, indent=2)
        
    print(f"Agent finished. Saved {len(deduped)} articles.")
    
    # Generate Summaries with Gemini
    from collections import defaultdict
    cat_articles = defaultdict(list)
    for a in deduped:
        cat_articles[a['category']].append(a)
        
    summaries = {}
    for cat in TOPICS.keys():
        if cat_articles.get(cat):
            print(f"Generating AI summary for {cat}...")
            summaries[cat] = generate_summary(cat, cat_articles[cat])
            
    sum_path = os.path.join(os.path.dirname(__file__), "news_summaries.json")
    with open(sum_path, "w", encoding="utf-8") as f:
        json.dump(summaries, f, indent=2)
        
    return len(deduped)

if __name__ == "__main__":
    import sys
    inc = sys.argv[1] if len(sys.argv) > 1 else ""
    run_agent(inc)
