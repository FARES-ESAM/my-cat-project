/**
 * Language Support and RTL Detection for CatVid Extension
 */

// RTL Languages that require right-to-left text direction
const RTL_LANGUAGES = ['ar', 'he', 'fa', 'ur'];

// Language-specific font mappings
const LANGUAGE_FONTS = {
  'ar': 'Noto Sans Arabic, Arial Unicode MS, Arial, sans-serif',
  'he': 'Noto Sans Hebrew, Arial Unicode MS, Arial, sans-serif',
  'uk': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'fa': 'Noto Sans Arabic, Arial Unicode MS, Arial, sans-serif',
  'ur': 'Noto Sans Arabic, Arial Unicode MS, Arial, sans-serif',
  'bn': 'Noto Sans Bengali, Arial Unicode MS, Arial, sans-serif',
  'sw': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'lt': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'lv': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'sl': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'hr': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'mt': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'sr': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'am': 'Noto Sans Ethiopic, Arial Unicode MS, Arial, sans-serif',
  'ha': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'kk': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'az': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'ka': 'Noto Sans Georgian, Arial Unicode MS, Arial, sans-serif',
  'hy': 'Noto Sans Armenian, Arial Unicode MS, Arial, sans-serif',
  'sq': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'mk': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'be': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'mo': 'Noto Sans, Arial Unicode MS, Arial, sans-serif',
  'mn': 'Noto Sans Mongolian, Arial Unicode MS, Arial, sans-serif',
  'ne': 'Noto Sans Devanagari, Arial Unicode MS, Arial, sans-serif',
  'si': 'Noto Sans Sinhala, Arial Unicode MS, Arial, sans-serif',
  'my': 'Noto Sans Myanmar, Arial Unicode MS, Arial, sans-serif',
  'km': 'Noto Sans Khmer, Arial Unicode MS, Arial, sans-serif',
  'lo': 'Noto Sans Lao, Arial Unicode MS, Arial, sans-serif'
};

/**
 * Initialize language support when DOM is loaded
 */
function initializeLanguageSupport() {
  // Get current language from Chrome extension API
  const currentLanguage = chrome.i18n.getUILanguage();
  const languageCode = currentLanguage.split('-')[0]; // Get base language code (e.g., 'ar' from 'ar-SA')
  
  // Set document language and direction
  document.documentElement.lang = languageCode;
  
  // Apply RTL direction if needed
  if (RTL_LANGUAGES.includes(languageCode)) {
    document.documentElement.dir = 'rtl';
    document.body.classList.add('rtl-layout');
  } else {
    document.documentElement.dir = 'ltr';
    document.body.classList.add('ltr-layout');
  }
  
  // Apply language-specific fonts
  if (LANGUAGE_FONTS[languageCode]) {
    document.documentElement.style.fontFamily = LANGUAGE_FONTS[languageCode];
  }
  
  // Load RTL CSS if needed
  if (RTL_LANGUAGES.includes(languageCode)) {
    loadRTLStyles();
  }
  
  console.log(`CatVid: Language support initialized for ${languageCode} (${currentLanguage})`);
}

/**
 * Load RTL-specific CSS styles
 */
function loadRTLStyles() {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.type = 'text/css';
  link.href = chrome.runtime.getURL('css/rtl-support.css');
  document.head.appendChild(link);
}

/**
 * Get localized message with fallback
 */
function getLocalizedMessage(key, substitutions = []) {
  try {
    return chrome.i18n.getMessage(key, substitutions);
  } catch (error) {
    console.warn(`CatVid: Missing translation for key: ${key}`);
    return key; // Return key as fallback
  }
}

/**
 * Format numbers for RTL languages
 */
function formatNumber(number, languageCode = null) {
  if (!languageCode) {
    languageCode = chrome.i18n.getUILanguage().split('-')[0];
  }
  
  // For RTL languages, we might want to use Arabic-Indic numerals
  // But for now, we'll keep Western numerals for better compatibility
  return number.toLocaleString();
}

/**
 * Format file sizes with proper RTL handling
 */
function formatFileSize(bytes, languageCode = null) {
  if (!languageCode) {
    languageCode = chrome.i18n.getUILanguage().split('-')[0];
  }
  
  const sizes = ['B', 'KB', 'MB', 'GB'];
  if (bytes === 0) return '0 B';
  
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const size = (bytes / Math.pow(1024, i)).toFixed(1);
  
  // For RTL languages, we might want to adjust the format
  if (RTL_LANGUAGES.includes(languageCode)) {
    return `${sizes[i]} ${size}`; // Unit first for RTL
  } else {
    return `${size} ${sizes[i]}`;
  }
}

/**
 * Handle text direction for mixed content (URLs, technical terms)
 */
function wrapMixedContent(text, className = 'mixed-content') {
  const currentLanguage = chrome.i18n.getUILanguage().split('-')[0];
  
  if (RTL_LANGUAGES.includes(currentLanguage)) {
    // Wrap URLs and technical terms to maintain LTR direction
    return text.replace(
      /(https?:\/\/[^\s]+|[a-zA-Z0-9._-]+\.[a-zA-Z]{2,}|\.m3u8|\.mp4|\.ts)/g,
      `<span class="${className}" dir="ltr">$1</span>`
    );
  }
  
  return text;
}

/**
 * Update UI elements with proper language support
 */
function updateUIForLanguage() {
  const currentLanguage = chrome.i18n.getUILanguage().split('-')[0];
  
  // Update all elements with data-i18n attribute
  document.querySelectorAll('[data-i18n]').forEach(element => {
    const key = element.getAttribute('data-i18n');
    const message = getLocalizedMessage(key);
    
    if (element.tagName === 'INPUT' && element.type === 'button') {
      element.value = message;
    } else if (element.tagName === 'INPUT' && element.placeholder !== undefined) {
      element.placeholder = message;
    } else {
      element.textContent = message;
    }
  });
  
  // Update title attributes
  document.querySelectorAll('[data-i18n-title]').forEach(element => {
    const key = element.getAttribute('data-i18n-title');
    const message = getLocalizedMessage(key);
    element.title = message;
  });
  
  // Handle mixed content in specific elements
  document.querySelectorAll('.url-display, .file-path, .technical-info').forEach(element => {
    element.innerHTML = wrapMixedContent(element.textContent);
  });
}

/**
 * Initialize language support when script loads
 */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeLanguageSupport);
} else {
  initializeLanguageSupport();
}

// Export functions for use in other scripts
window.CatVidLanguage = {
  initializeLanguageSupport,
  getLocalizedMessage,
  formatNumber,
  formatFileSize,
  wrapMixedContent,
  updateUIForLanguage,
  isRTL: () => RTL_LANGUAGES.includes(chrome.i18n.getUILanguage().split('-')[0])
};