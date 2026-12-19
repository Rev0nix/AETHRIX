const axios = require('axios');

const searchAmazonProducts = async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    if (!q || q.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be at least 2 characters',
      });
    }

    if (!process.env.RAINFOREST_API_KEY) {
      return res.status(503).json({
        success: false,
        message: 'Product search import is not configured (RAINFOREST_API_KEY missing)',
      });
    }

    const response = await axios.get('https://api.rainforestapi.com/request', {
      params: {
        api_key: process.env.RAINFOREST_API_KEY,
        type: 'search',
        amazon_domain: 'amazon.in',
        search_term: q.slice(0, 120),
      },
      timeout: 15000,
    });

    res.json({
      success: true,
      data: response.data.search_results || [],
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.response?.data?.message || err.message || 'Search failed',
    });
  }
};

module.exports = {
  searchAmazonProducts,
};
