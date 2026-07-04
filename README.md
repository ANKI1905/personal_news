# PULSE — Personal News Dashboard

A modern, AI-powered news aggregation dashboard that fetches real-time news from multiple sources, categorizes content intelligently, and displays it with a beautiful dark-mode interface.

## Features

✨ **Key Features:**
- 🤖 **AI-Powered Search** — Tavily API integration for intelligent web search
- 📊 **Category Summaries** — Dynamic summaries organized by Finance, Tech, AI, Geopolitics, Investments, & Mutual Funds
- 🔄 **Auto-Refresh** — Automatic news refresh every 5 minutes with live web search
- 💰 **Live Crypto Market** — Real-time Bitcoin, Ethereum, and other crypto prices via CoinGecko
- 🔖 **Bookmarks** — Save articles to localStorage for later reading
- 🌙 **Dark/Light Mode** — Toggle between themes
- 📱 **Responsive Design** — Works on desktop, tablet, and mobile
- ⚡ **Fast & Modern** — Built with vanilla JavaScript, no heavy frameworks
- 🎯 **Smart Filtering** — Personalization engine with include/exclude keywords & relevance threshold

## Project Structure

```
news-dashboard/
├── index.html          # Frontend HTML structure
├── style.css           # Premium dark-mode styling
├── app.js              # Frontend logic (fetch, render, UI)
├── config.js           # Configuration constants
├── server.py           # Backend Python server (HTTP handler)
├── agent.py            # AI agent with Tavily API integration
├── news_data.json      # Cached news articles (auto-updated)
├── README.md           # This file
└── requirements.txt    # Python dependencies
```

## Prerequisites

### System Requirements
- **Python 3.7+** (for backend server)
- **Modern Web Browser** (Chrome, Firefox, Safari, Edge)
- **Internet Connection** (for live news fetching & crypto prices)

### API Keys Required
1. **Tavily API Key** — For AI-powered web search
   - Sign up: https://tavily.com
   - Free tier includes 1,000 searches/month

## Installation

### 1. Clone or Download the Project
```bash
cd news-dashboard
```

### 2. Install Python Dependencies
```bash
pip install -r requirements.txt
```

Or manually install:
```bash
pip install requests
```

### 3. Set Up Tavily API Key
Create an environment variable for your Tavily API key:

**Windows (PowerShell):**
```powershell
$env:TAVILY_API_KEY = "your-api-key-here"
```

**Windows (Command Prompt):**
```cmd
set TAVILY_API_KEY=your-api-key-here
```

**Mac/Linux:**
```bash
export TAVILY_API_KEY="your-api-key-here"
```

Or edit `agent.py` and replace `"your-api-key"` directly:
```python
API_KEY = "your-actual-api-key"
```

## Running the Application

### Step 1: Start the Backend Server
```bash
python server.py
```

You should see:
```
Serving at http://localhost:8081
Backend agent ready.
```

### Step 2: Open in Browser
Visit: **http://localhost:8081**

The dashboard will:
1. Automatically trigger an initial web search
2. Fetch articles and categorize them
3. Display live crypto prices
4. Refresh every 5 minutes with fresh data

## Usage Guide

### Navigation
- **Category Tabs** — Click tabs to filter by Finance, Tech, AI, Geopolitics, Investments, or Mutual Funds
- **Search** — Use the search bar (Ctrl+K) to find articles
- **Refresh Button** — Manually trigger a web search for latest news

### Features

#### 📊 News Summary (Top of Feed)
- Shows category-wise article count
- Displays top 3 headlines per category
- Click collapse/expand (−/+) button to minimize

#### 🤖 Agent Copilot Panel
- Click **"Agent Copilot"** button in top-right
- Configure search preferences:
  - **Include Keywords** — Only show articles containing these terms
  - **Exclude Keywords** — Ignore articles with these terms
  - **Relevance Threshold** — Minimum relevance score (0-100)
- View real-time agent logs

#### 🔖 Bookmarks
- Click bookmark icon (🏷️) on any article to save
- Click bookmark button (🔖) in navbar to view saved articles
- Bookmarks persist in browser localStorage

#### 🌙 Theme Toggle
- Click moon icon (🌙) to switch between dark and light modes
- Preference is saved automatically

#### 💰 Crypto Market Ticker
- Live prices updated every 60 seconds
- Shows: Bitcoin, Ethereum, BNB, Solana, Ripple, Dogecoin
- 24-hour price change percentage

### Configuration

Edit `app.js` to modify:

```javascript
// Change articles per page
CONFIG.ARTICLES_PER_PAGE = 20;

// Add more crypto coins
CONFIG.CRYPTO_IDS = {
  bitcoin: { symbol: 'BTC', name: 'Bitcoin' },
  ethereum: { symbol: 'ETH', name: 'Ethereum' },
  // ... add more
};

// Change refresh intervals
CONFIG.MARKET_REFRESH_MS = 60000;  // 60 seconds for crypto
setInterval(..., 5 * 60 * 1000);   // 5 minutes for news
```

Edit `config.js` to modify news sources and topics:

```javascript
TOPICS: {
  finance: ['finance markets', 'global economy'],
  tech: ['technology news', 'software gadgets'],
  ai: ['artificial intelligence', 'machine learning'],
  geopolitics: ['geopolitics', 'international relations'],
  investments: ['stock market', 'investing'],
  mutualfunds: ['mutual funds', 'index funds']
}
```

## API Endpoints

### Backend Endpoints

**POST /api/refresh_news**
- Triggers AI agent to search the web for latest news
- Request body: `{ "includes": "optional,keywords,to,include" }`
- Response: `{ "status": "success", "message": "...", "count": 42 }`

**GET /news_data.json**
- Returns cached news articles in JSON format
- Auto-updated after each agent search

## Troubleshooting

### Port Already in Use
If port 8081 is already taken:

**Windows:**
```powershell
# Find process using port 8081
netstat -ano | findstr :8081

# Kill the process
taskkill /PID <PID> /F
```

**Mac/Linux:**
```bash
lsof -i :8081
kill -9 <PID>
```

### Articles Not Loading
1. Check internet connection
2. Verify Tavily API key is set correctly
3. Check browser console (F12) for errors
4. Ensure `news_data.json` exists in project folder

### Tavily API Errors
- Free tier: 1,000 searches/month
- Paid tier: Higher limits available
- Check API quota at: https://tavily.com/dashboard

### Server Not Starting
```bash
# Check Python version
python --version

# Should be 3.7+
# If not, try python3
python3 server.py
```

## Browser Console (Developer Tools)

Open DevTools (F12) to see:
- **Agent Logs** — Real-time search progress
- **Errors** — Any issues during fetching
- **Network** — API calls being made

## Performance Tips

1. **First Load** — Takes 5-10 seconds for initial web search
2. **Subsequent Loads** — Cached articles load instantly
3. **Auto-Refresh** — Happens every 5 minutes (can be adjusted)
4. **Market Data** — Updated every 60 seconds

## File Descriptions

| File | Purpose |
|------|---------|
| `index.html` | Frontend structure with semantic HTML |
| `style.css` | Premium dark-mode styling with glassmorphism |
| `app.js` | Main frontend logic (3000+ lines) |
| `config.js` | Configuration constants |
| `server.py` | HTTP server serving static files + API endpoint |
| `agent.py` | AI agent using Tavily for web search |
| `news_data.json` | Cached articles (auto-generated) |

## Dependencies

### Python
- `requests` — HTTP library for API calls

### Frontend
- Vanilla JavaScript (no frameworks)
- CSS3 with modern features (glassmorphism, grid, animations)
- Fetch API for browser networking

### External APIs
- **Tavily API** — Intelligent web search
- **CoinGecko API** — Cryptocurrency prices (free, no key needed)
- **Google News RSS** — RSS feed source (optional fallback)

## Future Enhancements

- [ ] User authentication & preferences sync
- [ ] Database backend for article history
- [ ] Email newsletter digest
- [ ] Mobile app (React Native)
- [ ] Advanced analytics & trending topics
- [ ] Multi-language support

## License

This project is open source and available under the MIT License.

## Support

For issues or feature requests:
1. Check the troubleshooting section above
2. Review browser console for error messages
3. Verify all prerequisites are installed
4. Ensure Tavily API key is valid

## Credits

Built with:
- **Tavily API** for intelligent news search
- **CoinGecko API** for cryptocurrency data
- **Modern CSS** for beautiful UI/UX

---

**Happy news reading! 📰✨**
