// ─── App Configuration ────────────────────────────────────────────────────────
const CONFIG = {
  // CORS Proxy for fetching XML directly
  CORS_PROXY: 'https://api.allorigins.win/get?url=',
  
  // Google News RSS Search Base
  GNEWS_SEARCH: 'https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=',

  COINGECKO: 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,binancecoin,solana,ripple,dogecoin&vs_currencies=usd&include_24hr_change=true',
  MARKET_REFRESH_MS: 60000,  // refresh market every 60s
  ARTICLES_PER_PAGE: 20,

  // Topics for dynamic news search instead of fixed feeds
  TOPICS: {
    finance: ['finance markets', 'global economy'],
    tech: ['technology news', 'software gadgets'],
    ai: ['artificial intelligence', 'machine learning'],
    geopolitics: ['geopolitics', 'international relations'],
    investments: ['stock market', 'investing'],
    mutualfunds: ['mutual funds', 'index funds']
  },

  CRYPTO_IDS: {
    bitcoin:     { symbol: 'BTC', name: 'Bitcoin'   },
    ethereum:    { symbol: 'ETH', name: 'Ethereum'  },
    binancecoin: { symbol: 'BNB', name: 'BNB'       },
    solana:      { symbol: 'SOL', name: 'Solana'    },
    ripple:      { symbol: 'XRP', name: 'Ripple'    },
    dogecoin:    { symbol: 'DOGE',name: 'Dogecoin'  }
  },

  // Category-specific placeholder images (used as fallback)
  PLACEHOLDERS: {
    finance:     'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=600&q=80',
    tech:        'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&q=80',
    ai:          'https://images.unsplash.com/photo-1677442136019-21780efad99a?w=600&q=80',
    geopolitics: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=600&q=80',
    investments: 'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=600&q=80',
    mutualfunds: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=600&q=80',
    default:     'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=600&q=80'
  }
};
