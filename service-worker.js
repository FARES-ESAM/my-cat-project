// Firefox MV3: options.js is loaded via manifest.json background.scripts
// Do not use importScripts() - it's not supported in Firefox MV3

// Firefox compatibility: detect browser type
const isFirefox = (typeof browser !== 'undefined' && typeof browser.runtime !== 'undefined');

// Firefox compatibility helper: get request origin
// Firefox uses originUrl/documentUrl instead of initiator (Chrome)
const getRequestOrigin = (details) => {
    // Firefox provides originUrl (full URL) instead of initiator (origin only)
    // We need to extract the origin from originUrl for consistency
    if (details.originUrl) {
        try {
            const url = new URL(details.originUrl);
            return url.origin;
        } catch (e) {
            return details.originUrl;
        }
    }
    if (details.documentUrl) {
        try {
            const url = new URL(details.documentUrl);
            return url.origin;
        } catch (e) {
            return details.documentUrl;
        }
    }
    // Chrome uses initiator which is already an origin
    return details.initiator;
};

let popupOpen = false;

let ruleIdCounter = 1;

// Firefox: offscreen API not supported, always false
let offscreenReady = false;

const storageCache = {};

const requestHeadersCache = [];

const recordingPairs = [];


try {
    chrome.action.setBadgeTextColor({ color: "#FFFFFF" });
    chrome.action.setBadgeBackgroundColor({ color: "#FF0000" });
} catch (e) {
    // Firefox may not support these methods
}


// Firefox: offscreen API not supported, these functions are no-ops
const checkOffscreenDocument = async (path) => {
    // Firefox does not support offscreen documents
    return false;
};


const createOffscreenDocument = async () => {
    // Firefox does not support offscreen API
    // In Firefox, background scripts run persistently, so we don't need offscreen
    offscreenReady = false;
};

const initStorage = async () => {
    const allStoredData = await chrome.storage.local.get();
    
    const allTabs = await chrome.tabs.query({});
    
    for (const tab of allTabs) {
        const storageKey = `storage${tab.id}`;
        const tabData = allStoredData[storageKey];
        
        if (typeof tabData === "object" && Object.keys(tabData).length) {
            storageCache[storageKey] = tabData;
            delete allStoredData[storageKey]; 
        }
    }
    

    if (allStoredData.tasks) delete allStoredData.tasks;
    if (allStoredData.queue) delete allStoredData.queue;
    
    const keysToRemove = Object.keys(allStoredData);
    if (keysToRemove.length) {
        chrome.storage.local.remove(keysToRemove);
    }
};

const loadOptions = () => {
    const processSizeOptions = (options) => {
        if (options?.size?.min) {
            options.size.min = 1024 * options.size.min; // KB -> Bytes
            if (options.size.min < 0) options.size.min = 0;
        }
        if (options?.size?.max) {
            options.size.max = 1024 * options.size.max; // KB -> Bytes
            if (options.size.max < 0) options.size.max = 0;
        }
    };
    
    return new Promise((resolve) => {
        try {
            chrome.storage.sync.get(["options"]).then((result) => {
                if (result.options !== undefined) {
                    const userOptions = result.options;
                    for (let key in OPTION) {
                        if (userOptions[key] !== undefined && key !== "lang") {
                            OPTION[key] = userOptions[key];
                        }
                    }
                }
                processSizeOptions(OPTION);
                resolve();
            });
        } catch (error) {
            processSizeOptions(OPTION);
            resolve();
        }
    });
};

const updateBadge = (storage, tabId) => {
    let count = Object.keys(storage).length;
    const text = count > 0 ? count.toString() : "";
    chrome.action.setBadgeText({ text, tabId });
};

const cleanupTabRules = (tabId) => {
    chrome.declarativeNetRequest.getSessionRules(function(rules) {
        const rulesToRemove = [];
        
        for (const rule of rules) {
            if (rule.condition.tabIds !== undefined && 
                rule.condition.tabIds.includes(tabId)) {
                rulesToRemove.push(rule.id);
            }
        }
        
        if (rulesToRemove.length > 0) {
            chrome.declarativeNetRequest.updateSessionRules({
                removeRuleIds: rulesToRemove
            });
        }
    });
};

const getNextRuleId = (existingId) => new Promise((resolve) => {
    if (existingId && typeof existingId === 'number' && existingId > 0) {
        resolve(existingId);
        return;
    }
    
    chrome.declarativeNetRequest.getSessionRules(function(rules) {
        let maxId = 2; 
        for (const rule of rules) {
            maxId = Math.max(maxId, rule.id);
        }
        maxId++;
        resolve(maxId);
    });
});

const checkLastError = () => {
    if (chrome.runtime.lastError) {
        console.warn(chrome.runtime.lastError.message);
        return true;
    }
    return false;
};

const removeRecordingPair = (source, receiver) => {
    const index = recordingPairs.findIndex(pair => 
        pair.source === source && pair.receiver === receiver
    );
    if (index > -1) {
        recordingPairs.splice(index, 1);
    }
};


const addRecordingPair = (source, receiver, mode) => {
    const exists = recordingPairs.some(pair => 
        pair.source === source && pair.receiver === receiver
    );
    
    if (!exists) {
        recordingPairs.push({ source, receiver, mode });
    }
};

const stopRecordingForTab = (tabId) => {
    const relatedPairs = recordingPairs.filter(pair => 
        pair.source === tabId || pair.receiver === tabId
    );
    
    if (relatedPairs.length) {
        for (const pair of relatedPairs) {
            const otherTab = pair.source === tabId ? pair.receiver : pair.source;
            const cmd = "REC_STOP";
            const parameter = {};
            
            if (otherTab === pair.source) {
                parameter.mode = pair.mode;
            }
            
            chrome.tabs.sendMessage(otherTab, { cmd, parameter }, () => {
                checkLastError();
            });
            
            removeRecordingPair(pair.source, pair.receiver);
        }
    }
};



chrome.declarativeNetRequest.getSessionRules(async function(rules) {
    if (rules.length === 0) return;
    

    const allTabs = await chrome.tabs.query({});
    const activeTabIds = [];
    
    for (const tab of allTabs) {
        if (!activeTabIds.includes(tab.id)) {
            activeTabIds.push(tab.id);
        }
    }
    
    const rulesToRemove = [];
    for (const rule of rules) {
        if (rule.condition.tabIds === undefined) continue;
        
        const hasActiveTab = rule.condition.tabIds.some(id => activeTabIds.includes(id));
        if (!hasActiveTab && !rulesToRemove.includes(rule.id)) {
            rulesToRemove.push(rule.id);
        }
    }
    
    if (rulesToRemove.length > 0) {
        chrome.declarativeNetRequest.updateSessionRules({
            removeRuleIds: rulesToRemove
        });
    }
});

chrome.runtime.onConnect.addListener(function(port) {
    if (port.name === "POPUP") {

        popupOpen = true;
        
        port.onDisconnect.addListener(function() {
            popupOpen = false;
            
            chrome.declarativeNetRequest.updateSessionRules({
                removeRuleIds: [ruleIdCounter]
            });
        });
    }
});


chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
    const { cmd, parameter } = message;
    
    if (cmd === "REC_ON_DATA") {
        const { recorderTab, data } = parameter;
        
        chrome.tabs.sendMessage(recorderTab, {
            cmd: cmd,
            parameter: { data }
        }, () => {
            checkLastError();
        });
        
        if (data.onended) {
            removeRecordingPair(sender.tab.id, recorderTab);
        }
        
        sendResponse();
        return true;
    }
    
    if (cmd === "BG_FETCH") {
        let { url, headers, method } = parameter;
        
        // Firefox: directly fetch in service worker (no offscreen API support)
        // Firefox background scripts run persistently, so we can fetch directly
        (async () => {
            try {
                
                // Add timeout using AbortController
                const abortController = new AbortController();
                const timeout = setTimeout(() => {
                    abortController.abort();
                }, 30000); // 30 second timeout
                
                const fetchOptions = {
                    signal: abortController.signal,
                    method: method || 'GET',
                    mode: 'cors',
                    credentials: 'include',
                    headers: headers || {}
                };
                
                const response = await fetch(url, fetchOptions);
                clearTimeout(timeout);
                
                if (!response.ok) {
                    sendResponse({ ok: false, statusText: `HTTP ${response.status}` });
                    return;
                }
                
                // Get the blob data
                const blob = await response.blob();
                
                // Firefox: blob URLs from background script may not be accessible in web page context
                // Send the blob directly - it will be serialized and can be used by content script
                sendResponse({ ok: true, content: blob });
            } catch (error) {
                if (error.name === 'AbortError') {
                    sendResponse({ ok: false, statusText: 'Request Timeout' });
                } else {
                    sendResponse({ ok: false, statusText: error.message || 'Network error' });
                }
            }
        })();
        
        return true; 
    }
    
    if (cmd === "GET_TAB_ID") {
        chrome.tabs.query({}).then((tabs) => {
            const currentTabId = sender.tab.id;
            const tabsCount = tabs.length;
            sendResponse({ currentTabId, tabsCount });
        });
        return true;
    }
    
    if (cmd === "SET_RULES") {
        const { ruleObject, ruleId } = parameter;
        
        getNextRuleId(ruleId).then((finalRuleId) => {
            try {
                ruleObject.id = finalRuleId;
                
                chrome.declarativeNetRequest.updateSessionRules({
                    removeRuleIds: [finalRuleId],
                    addRules: [ruleObject]
                }, function() {
                    checkLastError();
                    sendResponse(finalRuleId);
                });
            } catch (error) {
                sendResponse(0); 
            }
        });
        
        return true;
    }
    
    if (cmd === "REMOVE_RULES") {
        let { ruleId } = parameter;
        

        if (typeof ruleId !== 'number') {
            ruleId = parseInt(ruleId, 10);
        }
        
        if (ruleId && !isNaN(ruleId) && ruleId > 0) {
            chrome.declarativeNetRequest.updateSessionRules({
                removeRuleIds: [ruleId]
            });
        }
        
        sendResponse();
        return true;
    }
    
    if (cmd === "OPEN_INITIATOR") {
        const { initiator } = parameter;
        
        chrome.tabs.create({
            url: initiator,
            index: sender.tab.index + 1 
        });
        
        sendResponse("");
        return true;
    }
    

    if (cmd === "GET_ICON") {
        sendResponse(sender.tab.favIconUrl);
        return true;
    }
    
    if (cmd === "RESET_OPTIONS") {
        const { storageKey } = parameter;
        
        loadOptions().then(() => {
            if (!storageKey) {
                sendResponse();
                return;
            }
            
            const tabStorage = storageCache[storageKey];
            const keysToRemove = [];
            

            for (const requestId in tabStorage) {
                const videoInfo = tabStorage[requestId];
                const hostname = new URL(videoInfo.url).hostname;
                
                if (hostname && OPTION.domain.includes(hostname)) {
                    keysToRemove.push(requestId);
                }
            }
            

            if (keysToRemove.length > 0) {
                for (const key of keysToRemove) {
                    delete tabStorage[key];
                }
                

                if (Object.keys(tabStorage).length === 0) {
                    delete storageCache[storageKey];
                    chrome.storage.local.remove([storageKey], () => {
                        sendResponse();
                    });
                } else {

                    chrome.storage.local.set({ [storageKey]: tabStorage }, () => {
                        sendResponse();
                    });
                }
            } else {
                sendResponse();
            }
        });
        
        return true;
    }
    

    if (cmd === "TAB_ACTIVE") {
        chrome.tabs.update(sender.tab.id, { active: true }, () => {
            sendResponse();
        });
        return true;
    }
    
    if (cmd === "OPEN_DOWNLOADS") {
        chrome.tabs.create({
            url: "chrome://downloads/",
            index: sender.tab.index + 1
        });
        sendResponse();
        return true;
    }
    
    if (cmd === "REC_START") {
        const { targetTab, mode, quickStart } = parameter;
        

        chrome.tabs.update(targetTab, { active: true });
        

        chrome.tabs.sendMessage(targetTab, {
            cmd: cmd,
            parameter: {
                tab: sender.tab.id,    
                mode: mode,             
                quickStart: quickStart  
            }
        }, () => {
            if (!checkLastError()) {
                addRecordingPair(targetTab, sender.tab.id, mode);
            }
        });
        
        sendResponse();
        return true;
    }
    

    if (cmd === "REC_STOP") {
        const { tabId, mode } = parameter;
        

        chrome.tabs.sendMessage(tabId, {
            cmd: cmd,
            parameter: { mode }
        }, () => {
            if (checkLastError() && mode === "msr") {
                chrome.tabs.sendMessage(sender.tab.id, {
                    cmd: cmd,
                    parameter: {}
                });
            }
        });
        
        removeRecordingPair(tabId, sender.tab.id);
        
        sendResponse();
        return true;
    }
    
    if (cmd === "REC_SPEED_UP") {
        const { targetTab, speed } = parameter;
        
        chrome.tabs.sendMessage(targetTab, {
            cmd: cmd,
            parameter: { speed }
        }, () => {
            checkLastError();
        });
        
        sendResponse();
        return true;
    }
    

    if (cmd === "REC_RESTART") {
        const { tabId } = parameter;
        
        chrome.tabs.sendMessage(tabId, {
            cmd: cmd,
            parameter: {}
        }, () => {

            if (!checkLastError()) {
                addRecordingPair(tabId, sender.tab.id, "msr");
            }
        });
        
        sendResponse();
        return true;
    }
    

    if (cmd === "REC_ERROR") {
        const { tabId, fatal, message } = parameter;
        
        chrome.tabs.sendMessage(tabId, {
            cmd: cmd,
            parameter: { fatal, message }
        }, () => {
            checkLastError();
        });
        
        sendResponse();
        return true;
    }
    
    if (cmd === "REMOVE_ALL_FRAME_MODAL") {
        chrome.tabs.sendMessage(sender.tab.id, {
            cmd: cmd,
            parameter: {}
        });
        
        sendResponse();
        return true;
    }
    

    if (cmd === "INJECT_STORAGE_REGISTER") {
        // Use documentId if available (Chrome), otherwise use frameId (Firefox fallback)
        const docId = sender.documentId || `frame_${sender.tab?.id}_${sender.frameId}`;
        

        if (docId && !requestHeadersCache.includes(docId)) {
            requestHeadersCache.push(docId);
        }
        
        sendResponse();
        return true;
    }
    

    sendResponse();
});



chrome.tabs.onRemoved.addListener(function(tabId) {

    cleanupTabRules(tabId);
    

    const storageKey = `storage${tabId}`;
    chrome.storage.local.remove([storageKey]);
    

    if (storageCache[storageKey]) {
        delete storageCache[storageKey];
    }
    

    stopRecordingForTab(tabId);
});


chrome.tabs.onUpdated.addListener(function(tabId, changeInfo, tab) {
    if (changeInfo.status === "loading" && changeInfo.url) {
        const storageKey = `storage${tabId}`;
        
        if (storageCache[storageKey]) {
            delete storageCache[storageKey];
        }
        
        chrome.storage.local.remove([storageKey], () => {
            updateBadge(storageCache[storageKey] || {}, tabId);
        });
        
        stopRecordingForTab(tabId);
    }
});


async function initWebRequestListeners() {

    await loadOptions();
    

    await initStorage();
    
    const getHeader = (name, headers) => {
        name = name.toLowerCase();
        for (let i = 0; i < headers.length; i++) {
            if (headers[i].name.toLowerCase() === name) {
                return headers[i].value.toLowerCase();
            }
        }
        return null;
    };
    
    const getContentType = (format, fallback) => {
        const contentTypeMap = {
            m3u8: "video/mp4",
            m3u: "video/mp4",
            mp4: "video/mp4",
            "3gp": "video/3gpp",
            flv: "video/x-flv",
            mov: "video/quicktime",
            avi: "video/x-msvideo",
            wmv: "video/x-ms-wmv",
            webm: "video/webm",
            ogg: "video/ogg",
            ogv: "video/ogg",
            f4v: "video/x-f4v",
            acc: "application/vnd.americandynamics.acc",
            mkv: "video/x-matroska",
            rmvb: "application/vnd.rn-realmedia-vbr",
            m4s: "video/iso.segment",
            mp3: "audio/mpeg",
            wav: "audio/wav"
        };
        
        return contentTypeMap[format] ? contentTypeMap[format] : fallback;
    };
    
    const requestHeadersStorage = {};
   
    const blacklistedDomains = ["youtube.com", "globo.com"];
    

    const supportedFormats = [
        "m3u8", "m3u", "mp4", "3gp", "flv", "mov", "avi", 
        "wmv", "webm", "f4v", "acc", "mkv", "mp3", "wav", "ogg"
    ];
    

    const excludedHeaders = [
        "range", "content-length", "content-type", 
        "accept-encoding", "accept", "accept-language"
    ];
    
    // Firefox compatibility: use originUrl instead of initiator
    // Firefox also doesn't support extraHeaders option
    chrome.webRequest.onBeforeSendHeaders.addListener(
        function(details) {
            // Get origin - works for both Firefox and Chrome
            const origin = getRequestOrigin(details);
            
            // For media type, always store headers even without origin (Firefox compatibility)
            if (details.type === "media") {
                const headers = details.requestHeaders;
                requestHeadersStorage[details.requestId] = headers || {};
                return;
            }
            
            if (!origin) return;
            
            if (origin.indexOf("http") !== 0) return;
            
            const headers = details.requestHeaders;
            requestHeadersStorage[details.requestId] = headers || {};
        },
        {
            urls: ["<all_urls>"],
            types: ["media", "xmlhttprequest", "object", "other"]
        },
        ["requestHeaders"]  // Remove extraHeaders - not needed for reading, only for modifying
    );
    
    chrome.webRequest.onResponseStarted.addListener(
        async function(details) {

            let {
                requestId,      
                url,            
                tabId,          
                method,         
                responseHeaders,
                statusCode      
            } = details;
            
            // Firefox compatibility: use originUrl instead of initiator
            let initiator = getRequestOrigin(details);
            // Firefox doesn't support documentId, use frameId as fallback identifier
            let documentId = details.documentId || `frame_${tabId}_${details.frameId}`;
            
            let requestHeaders = [];
            if (requestHeadersStorage[requestId]) {
                requestHeaders = requestHeadersStorage[requestId];
                delete requestHeadersStorage[requestId]; 
            }
            

            const isRedirect = requestHeaders.some(header => 
                header.name.toLowerCase() === "x-original-request-id"
            );
            if (isRedirect) return;
            
          

            if (url.indexOf("http") !== 0) return;
            
            // For media type requests, allow even without initiator (Firefox compatibility)
            // Firefox may not always provide originUrl for media requests
            if (!initiator && details.type !== "media") {
                return;
            }
            if (initiator && initiator.indexOf("http") !== 0) return;
            
            // Skip blacklist and site check if no initiator (media requests in Firefox)
            if (initiator) {
                const initiatorHostname = new URL(initiator).hostname;
                for (const domain of blacklistedDomains) {
                    if (initiatorHostname.endsWith(domain)) return;
                }
                
                if (initiator.indexOf(OPTION.site) === 0) return;
            }
            

            if (tabId === -1) {
                const found = await new Promise((resolve) => {
                    chrome.tabs.query({ active: true, lastFocusedWindow: true })
                        .then(([activeTab]) => {
                            if (activeTab) {
                                // If we have initiator, check if it matches
                                // Otherwise just use the active tab
                                if (!initiator || activeTab.url.includes(initiator)) {
                                    tabId = activeTab.id;
                                    resolve(true);
                                } else {
                                    resolve(false);
                                }
                            } else {
                                resolve(false);
                            }
                        });
                });
                
                if (!found) {
                    return;
                }
            }
            
         

            if (responseHeaders.length < 1) {
                return;
            }
            

            if (statusCode < 200 || statusCode > 300) {
                return;
            }
            

            
            const urlHostname = new URL(url).hostname;
            if (urlHostname) {
                const isAdDomain = (hostname) => {
                    const adDomains = ["doppiocdn", "adtng", "afcdn", "sacdnssedge"];
                    const parts = hostname.split(".");
                    parts.pop(); 
                    const partsCount = parts.length;
                    
                    if (partsCount > 0) {
                        const secondLevelDomain = parts[partsCount - 1];
                        if (adDomains.indexOf(secondLevelDomain) > -1) {
                            return true;
                        }
                    }
                    return false;
                };
                
                if (isAdDomain(urlHostname)) return;
         
                if (OPTION.domain.includes(urlHostname)) return;
            }
            
            
            let fileSize = 0;
            

            const parseContentRange = (headers) => {
                let range = getHeader("Content-Range", headers);
                if (!range) return null;
                
                range = range.split(" ");
                if (range.length !== 2) return null;
                
                range = range[1].split("/");
                if (range.length !== 2) return null;
                
                range[1] = parseInt(range[1]);
                if (!range[1]) return null;
                
                return { chunk: range[0], total: range[1] };
            };
            
            const parseContentLength = (headers) => {
                let length = getHeader("Content-Length", headers);
                if (!length) return 0;
                
                length = parseInt(length);
                return length < 1 ? 0 : length;
            };
            

            let contentRange = parseContentRange(responseHeaders);
            fileSize = contentRange ? contentRange.total : parseContentLength(responseHeaders);
            
            
            let contentType = getHeader("content-type", responseHeaders);
            
            if (contentType) {

                if (contentType.includes(";")) {
                    const parts = contentType.split(";");
                    for (let part of parts) {
                        part = part.trim();
                        if (part) {
                            contentType = part;
                            break;
                        }
                    }
                }
            } else {

                let { pathname } = new URL(url);
                pathname = pathname.toLowerCase();
                

                if (details.type === "media") {
                    if (pathname.endsWith(".mp4")) contentType = "video/mp4";
                    if (pathname.endsWith(".webm")) contentType = "video/webm";
                }
                

                if (details.type === "xmlhttprequest" && pathname.endsWith(".m3u8")) {
                    contentType = "application/vnd.apple.mpegurl";
                }
                
                if (!contentType) return;
            }
            

            const isTextContentType = (ct) => {
                if (ct.startsWith("text/")) return true;
                
                const textTypes = [
                    "application/json",
                    "application/xml",
                    "application/javascript"
                ];
                return textTypes.some(type => ct === type);
            };
            
            if (details.type === "xmlhttprequest" && 
                documentId && 
                requestHeadersCache.includes(documentId) && 
                method === "GET" && 
                isTextContentType(contentType)) {
                

                const isAnalytics = /google-analytics\.com|google\.com|googleadservices|doubleclick/.test(url);
                
                if (!isAnalytics) {
                    const isM3U8 = await new Promise((resolve) => {
                        // Send message without documentId option for Firefox compatibility
                        chrome.tabs.sendMessage(tabId, {
                            cmd: "CHECK_TEXT_CONTENT",
                            parameter: {
                                url: url,
                                headers: requestHeaders,
                                method: method,
                                requestId: requestId
                            }
                        }, (response) => {
                            if (chrome.runtime.lastError) {
                                resolve(false);
                            } else {
                                resolve(response);
                            }
                        });
                    });
                    

                    if (isM3U8) {
                        contentType = "application/vnd.apple.mpegurl";
                    }
                }
            }
            
            const extractFileName = (details) => {
                const { responseHeaders, url, type } = details;
                let fileName = null;
                

                let disposition = getHeader("content-disposition", responseHeaders);
                if (disposition) {
                    disposition = disposition.split(";");
                    for (let i = 0; i < disposition.length; i++) {
                        if (disposition[i].indexOf("filename=") > -1) {
                            disposition[i] = disposition[i]
                                .replace(/filename=/i, "")
                                .replace(/\"/g, "")
                                .replace(/\'/g, "")
                                .replace(/(^\s*)|(\s*$)/g, "");
                            
                            fileName = disposition[i];
                            if (fileName) return fileName;
                            break;
                        }
                    }
                }
                

                disposition = url
                    .replace(/http:\/\//i, "")
                    .replace(/https:\/\//i, "");
                disposition = disposition.split("?");
                disposition = disposition[0].split("/");
                
                if (disposition.length < 2) return null;
                
                disposition = disposition[disposition.length - 1];
                

                if (!disposition && type === "media") {
                    disposition = "undefined.mp4";
                }
                
                return disposition || fileName;
            };
            
            let fileName = extractFileName(details);
            if (!fileName) fileName = "no-filename";
            

            

            const getExtension = (name) => {
                let parts = name.split(".");
                return parts.length < 2 ? null : parts[parts.length - 1].toLowerCase();
            };
            
            const detectFormat = (fileName, contentType) => {
                if (fileName.includes("master.txt") && contentType.indexOf("text/plain") === 0) {
                    return "m3u8";
                }
                
                let extension = getExtension(fileName);
                

                const commonFormats = [
                    "m3u8", "m3u", "mp4", "webm", "avi", 
                    "ogg", "flv", "mkv", "3gp", "mp3"
                ];
                

                const formatMapping = {
                    general: {
                        "application/vnd.apple.mpegurl": ["m3u8", "m3u"],
                        "application/x-mpegurl": ["m3u8", "m3u"],
                        "application/vnd.americandynamics.acc": ["acc"],
                        "application/vnd.rn-realmedia-vbr": ["rmvb"],
                        "video/mp4": ["mp4", "m4s"],
                        "video/3gpp": ["3gp"],
                        "video/3gpp2": ["3gp2"],
                        "video/x-flv": ["flv"],
                        "video/quicktime": ["mov"],
                        "video/x-msvideo": ["avi"],
                        "video/x-ms-wmv": ["wmv"],
                        "video/webm": ["webm"],
                        "video/ogg": ["ogg", "ogv"],
                        "video/x-f4v": ["f4v"],
                        "video/x-matroska": ["mkv"],
                        "video/iso.segment": ["m4s"],
                        "audio/mpeg": ["mp3"],
                        "audio/wav": ["wav"],
                        "audio/ogg": ["ogg"]
                    },

                    stream: {
                        "application/octet-stream": commonFormats,
                        "binary/octet-stream": commonFormats
                    }
                };
                

                if (formatMapping.general[contentType]) {
                    if (!extension) return formatMapping.general[contentType][0];
                    
                    let index = formatMapping.general[contentType].indexOf(extension);
                    return index < 0 ? formatMapping.general[contentType][0] : formatMapping.general[contentType][index];
                }
                

                if (formatMapping.stream[contentType]) {
                    if (!extension) return null;
                    
                    let index = formatMapping.stream[contentType].indexOf(extension);
                    return index < 0 ? null : formatMapping.stream[contentType][index];
                }
                

                return commonFormats.includes(extension) ? extension : null;
            };
            
            let format = detectFormat(fileName, contentType);
            
            if (!format) {

                if (details.type !== "xmlhttprequest" || !contentRange) {
                    return;
                }
                
                const isVideoSrc = await new Promise((resolve) => {
                    const timeout = setTimeout(() => resolve(false), 2000);
                    
                    chrome.tabs.sendMessage(tabId, {
                        cmd: "CHECK_VIDEO_SRC",
                        parameter: { url }
                    }, (response) => {
                        if (chrome.runtime.lastError) {
                            clearTimeout(timeout);
                            resolve(false);
                            return;
                        }
                        clearTimeout(timeout);
                        resolve(typeof response === "boolean" && response);
                    });
                });
                
                if (!isVideoSrc) {
                    return;
                }
                

                format = "mp4";
            }
            

            if (supportedFormats.indexOf(format) < 0) {
                return;
            }
            

            let videoType = format;
            
            if (format !== "m3u8" && format !== "m3u") {

                if (!fileSize) {
                    return;
                }
                

                if (OPTION.size.min && fileSize < OPTION.size.min) {
                    return;
                }
                if (OPTION.size.max && fileSize > OPTION.size.max) {
                    return;
                }
            } else {
                videoType = "hls";
            }
            

            const storageKey = `storage${tabId}`;
            

            let tabStorage = storageCache[storageKey];
            if (!tabStorage) {
                tabStorage = {};
                storageCache[storageKey] = tabStorage;
            }
            

            if (Object.keys(tabStorage).length > 30) return;
            

            const urlExists = (url, storage) => {
                for (let key in storage) {
                    if (storage[key].url === url) return true;
                }
                return false;
            };
            

            if (urlExists(url, tabStorage)) {
                updateBadge(tabStorage, tabId);
                return;
            }
            
            const filteredHeaders = {};
            for (const header of requestHeaders) {
                if (!excludedHeaders.includes(header.name.toLowerCase())) {
                    filteredHeaders[header.name] = header.value;
                }
            }
            
            tabStorage[requestId] = {
                storageKey: storageKey,           
                requestId: requestId,             
                url: url,                         
                method: method === "POST" ? "POST" : "GET", 
                format: format,                   
                contentType: getContentType(format, contentType), 
                name: fileName,                   
                size: fileSize,                   
                headers: filteredHeaders,         
                type: videoType                   
            };
           
            chrome.storage.local.set({ [storageKey]: tabStorage }, () => {
                if (chrome.runtime.lastError) {
                    // Storage error - silently ignore
                } else {
                    updateBadge(tabStorage, tabId);
                }
            });
            
            
            if (popupOpen) {
                chrome.runtime.sendMessage({
                    cmd: "POPUP_APPEND_ITEMS",
                    parameter: {
                        tab: tabId,
                        item: { [requestId]: tabStorage[requestId] }
                    }
                }, () => {
                    if (chrome.runtime.lastError) {
                        console.warn("POPUP closed");
                    }
                });
            }
        },
        {
            urls: ["<all_urls>"],
            types: ["media", "xmlhttprequest", "object", "other"]
        },
        ["responseHeaders"]
    );
    
    
    chrome.webRequest.onBeforeSendHeaders.addListener(
        function(details) {
            // Reserved for future use
        },
        {
            urls: ["<all_urls>"],
            types: ["main_frame"]
        },
        ["requestHeaders"]  // Remove extraHeaders for Firefox compatibility
    );
}


initWebRequestListeners();
