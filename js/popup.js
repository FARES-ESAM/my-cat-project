if (typeof window.Hls === 'undefined') {
    window.Hls = {};
    window.Hls.isSupported = () => false;
}


class Popup {
    constructor() {
       

        this.disableDetailUrl = "/blog/not-support-youtube";
        

        this.tab = null;
        

        this.options = OPTION;
        

        this.langDir = "";
        

        this.langCode = "en";
        

        this.disable = false;
        

        this.bootstrap = null;
        

        this.ruleId = 1;
        

        this.items = [];
        

        this.storageKey = null;
        

        this.isMobile = false;
        

        this.langRender();
        

        this.$item = this.selector("item").cloneNode(true);
        this.selector("item").remove();
        

        this.$loading = this.selector("loading");           
        this.$empty = this.selector("empty");               
        this.$disable = this.selector("disable");           
        this.$container = this.selector("container");       
        this.$list = this.selector("list");                 
        this.$optionsBtn = this.selector("optionsBtn");     
        this.$options = this.selector("options");           
        this.$record = this.selector("record", true);       
        this.$inject = this.selector("inject", true);       
        this.$injectWrap = this.selector("injectWrap", true); 
        this.$noResourceLead = this.selector("noResourceLead");
        this.$noResourceBottom = this.selector("noResourceBottom"); 
        this.$home = this.selector("home");                 
        this.$disableDetail = this.selector("disableDetail"); 
    }
    

    itemToggle(element, size) {
        const { max, min } = this.options.size;
        let shouldHide = true;
        

        if (min !== 0 && max !== 0) {

            shouldHide = size < min || size > max;
        } else if (min !== 0 || max !== 0) {

            if (min === 0) {
                shouldHide = size > max;
            } else {
                shouldHide = size < min;
            }
        }
        

        if (shouldHide) {
            element.classList.add("d-none");
        } else {
            element.classList.remove("d-none");
        }
    }
    

    optionRender() {

        this.$options.classList.add("offcanvas");
        this.$options.classList.remove("d-none");
        const offcanvas = new this.bootstrap.Offcanvas(this.$options);
        

        this.$optionsBtn.onclick = () => {
            offcanvas.toggle();
        };
        

        document.querySelectorAll(".tooltip-toggle").forEach((el) => {
            new this.bootstrap.Tooltip(el);
        });
        
        const { $options, options } = this;
        

        const sizeMinInput = this.selector("sizeMin", false, $options);
        const sizeMaxInput = this.selector("sizeMax", false, $options);
        const noAddDomainTipCheckbox = this.selector("noAddDomainTip", false, $options);
        

        sizeMinInput.value = options.size.min / 1024;
        sizeMaxInput.value = options.size.max / 1024;
        noAddDomainTipCheckbox.checked = !options.noAddDomainTip;
        

        for (const domain of options.domain) {
            this.createOptionDomain(domain);
        }
        

        sizeMinInput.onblur = () => {
            let value = sizeMinInput.value || 0;
            if (value) {
                value = parseInt(value);
            } else {
                sizeMinInput.value = 0;
            }
            

            value *= 1024;
            
            if (value !== this.options.size.min) {
                this.options.size.min = value;
                this.saveOptions().then(() => {

                    for (const item of this.items) {
                        if (item.detail.type !== "hls") {
                            this.itemToggle(item.$item, item.detail.size);
                        }
                    }
                    this.toast(this.lang("popup_option_setup_success"));
                });
            }
        };
        

        sizeMaxInput.onblur = () => {
            let value = sizeMaxInput.value || 0;
            if (value) {
                value = parseInt(value);
            } else {
                sizeMaxInput.value = 0;
            }
            
            value *= 1024;
            
            if (value !== this.options.size.max) {
                this.options.size.max = value;
                this.saveOptions().then(() => {
                    for (const item of this.items) {
                        if (item.detail.type !== "hls") {
                            this.itemToggle(item.$item, item.detail.size);
                        }
                    }
                    this.toast(this.lang("popup_option_setup_success"));
                });
            }
        };
        

        noAddDomainTipCheckbox.onclick = () => {
            this.options.noAddDomainTip = !noAddDomainTipCheckbox.checked;
            this.saveOptions().then(() => {
                this.toast(this.lang("popup_option_setup_success"));
            });
        };
    }
    

    createOptionDomain(domain) {
        const domainContainer = this.selector("domain", false, this.$options);
        const noDomainTip = this.selector("noDomain", false, this.$options);
        

        if (!noDomainTip.classList.contains("d-none")) {
            noDomainTip.classList.add("d-none");
        }
        

        const itemDiv = document.createElement("div");
        itemDiv.className = "d-flex justify-content-between align-items-center mb-1";
        

        const domainSpan = document.createElement("span");
        domainSpan.className = "flex-grow-1 text-truncate me-2 text-decoration-underline";
        domainSpan.innerText = domain;
        

        const deleteBtn = document.createElement("button");
        deleteBtn.className = "btn btn-light";
        deleteBtn.innerHTML = '<i class="bi bi-trash3"></i>';
        
        itemDiv.appendChild(domainSpan);
        itemDiv.appendChild(deleteBtn);
        domainContainer.appendChild(itemDiv);
        

        deleteBtn.onclick = () => {
            deleteBtn.onclick = null;
            

            const index = this.options.domain.indexOf(domain);
            if (index > -1) {
                this.options.domain.splice(index, 1);
                this.saveOptions();
            }
            

            itemDiv.remove();
            

            if (this.options.domain.length === 0) {
                noDomainTip.classList.remove("d-none");
            }
        };
    }
    

    langRender() {

        document.querySelectorAll(".lang-title").forEach((el) => {
            let key = el.getAttribute("title");
            if (key) {
                key = key.trim();
                el.setAttribute("title", this.lang(key));
            } else {
                key = el.getAttribute("data-bs-title");
                if (key) {
                    key = key.trim();
                    el.setAttribute("data-bs-title", this.lang(key));
                }
            }
        });
        

        document.querySelectorAll(".lang").forEach((el) => {
            let key = el.innerText.trim();
            if (key) {
                el.innerHTML = this.lang(key);
            }
        });
    }
    

    getVideoFromTab() {

        const getVideos = () => {
            const videos = document.querySelectorAll("video");
            const result = [];
            
            for (const video of videos) {

                if (video.muted) continue;
                
                let isRecordable = false;
                

                if (video.srcObject) {
                    isRecordable = true;
                } else if (video.src && video.src.startsWith("blob:")) {
                    isRecordable = true;
                } else {
                    const sources = video.querySelectorAll("source");
                    if (sources.length) {
                        isRecordable = Array.from(sources).some(
                            s => s.src?.startsWith("blob:")
                        );
                    }
                }
                
                if (isRecordable) {
                    result.push({
                        live: !isFinite(video.duration)
                    });
                }
            }
            
            return result;
        };
        
        return new Promise((resolve) => {
            chrome.scripting.executeScript({
                target: { tabId: this.tab.id, allFrames: true },
                func: getVideos
            }).then((results) => {
                const videos = [];
                for (const result of results) {
                    const { result: frameVideos } = result;
                    if (frameVideos.length) {
                        videos.push(...frameVideos);
                    }
                }
                resolve(videos);
            }).catch(() => {
                resolve([]);
            });
        });
    }


    async init(isNarrow = false) {

        const { bootstrap } = await import("../bootstrap/js/bootstrap.bundle.min.js");
        this.bootstrap = bootstrap;
        

        await this.getOptions();
        

        this.langDir = await this.getLangDir();
        

        this.tab = await new Promise((resolve) => {
            chrome.tabs.query({ currentWindow: true }).then((tabs) => {
                for (const tab of tabs) {
                    if (tab.active) {
                        resolve(tab);
                        break;
                    }
                }
                

                chrome.storage.local.get(["tasks"], ({ tasks }) => {
                    if (!tasks) return;
                    
                    const validTasks = tasks.filter(task => 
                        tabs.some(tab => 
                            tab.id === task.tabId && 
                            tab.url.startsWith(this.options.site)
                        )
                    );
                    
                    if (validTasks.length !== tasks.length) {
                        chrome.storage.local.set({ tasks: validTasks });
                    }
                });
            });
        });
        

        if (!this.tab.url.startsWith(this.options.site)) {
            chrome.tabs.sendMessage(
                this.tab.id,
                { cmd: "DETECT_INJECT_STORAGE", parameter: {} },
                { frameId: 0 },
                async (hasInjectStorage) => {
                    if (chrome.runtime.lastError) return;
                    

                    const hasBlobVideo = await new Promise((resolve) => {
                        chrome.tabs.sendMessage(
                            this.tab.id,
                            { cmd: "DETECT_BLOB_VIDEO", parameter: { topInject: hasInjectStorage } },
                            (result) => {
                                if (chrome.runtime.lastError) {
                                    resolve(false);
                                } else {
                                    resolve(true);
                                }
                            }
                        );
                    });
                    

                    if (hasBlobVideo) {
                        this.$injectWrap.forEach(el => {
                            el.classList.remove("d-none");
                        });
                        
                        if (hasInjectStorage === true) {
                            this.$inject.forEach(el => {
                                el.checked = true;
                            });
                        }
                    }
                }
            );
        }
        

        this.optionRender();
        

        this.$home.onclick = () => {
            chrome.tabs.create({
                url: this.options.site + this.langDir,
                index: this.tab.index + 1
            });
        };
        

        this.$disableDetail.onclick = () => {
            chrome.tabs.create({
                url: this.options.site + this.langDir + this.disableDetailUrl,
                index: this.tab.index + 1
            });
        };
        

        this.$record.forEach((btn) => {
            btn.onclick = () => {
                const noMediaTip = this.lang("popup_record_no_media_tips");
                

                if (!this.tab.url?.startsWith("http")) {
                    this.toast(noMediaTip, 3000, true);
                    return;
                }
                

                this.getVideoFromTab().then((videos) => {
                    if (!videos.length) {
                        this.toast(noMediaTip, 8000, true);
                        return;
                    }
                    

                    const recordParams = {
                        targetTab: this.tab.id,
                        type: "rec",
                        quickStart: videos.length === 1 && videos[0].live,
                        mode: "mse"
                    };
                    
                    this.createTab(recordParams, true);
                });
            };
        });
        

        this.$inject.forEach((checkbox) => {
            checkbox.onclick = () => {
                const enable = checkbox.checked;
                
                chrome.tabs.sendMessage(
                    this.tab.id,
                    { cmd: "INJECT_CAPTURE", parameter: { enable } },
                    (result) => {
                        if (chrome.runtime.lastError) return;
                        
                        if (result === true) {

                            setTimeout(() => {
                                chrome.tabs.reload(this.tab.id);
                                window.close();
                            }, 2000);
                        }
                    }
                );
            };
        });
        

        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            const { cmd, parameter } = message;
            

            if (cmd === "POPUP_APPEND_ITEMS") {
                if (!parameter.tab || !parameter.item || this.disable) {
                    sendResponse();
                    return true;
                }
                

                if (this.tab.id !== parameter.tab) {
                    sendResponse();
                    return true;
                }
                

                this.$empty.classList.add("d-none");
                this.$container.classList.remove("d-none");
                

                for (const requestId in parameter.item) {
                    this.itemCreate(parameter.item[requestId]);
                }
                
                sendResponse();
                return true;
            }
        });
        

        const blacklist = ["youtube.com", "globo.com"];
        if (this.tab.url.indexOf("http") === 0) {
            const hostname = new URL(this.tab.url).hostname;
            
            for (const domain of blacklist) {
                if (hostname.endsWith(domain)) {
                    this.$loading.remove();
                    this.$disable.classList.remove("d-none");
                    this.disable = true;
                    return;
                }
            }
        }
        

        this.storageKey = `storage${this.tab.id}`;
        

        const storedVideos = await new Promise((resolve) => {
            try {
                chrome.storage.local.get([this.storageKey], (result) => {
                    if (Object.keys(result).length > 0) {
                        resolve(result[this.storageKey]);
                    } else {
                        resolve({});
                    }
                });
            } catch (error) {
                resolve({});
            }
        });
        

        if (Object.keys(storedVideos).length === 0) {
            this.$loading.remove();
            this.$empty.classList.remove("d-none");
            return;
        }
        

        this.$loading.remove();
        this.$container.classList.remove("d-none");
        
        for (const requestId in storedVideos) {
            this.itemCreate(storedVideos[requestId]);
        }
        

        try {
            const mobileRegex = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|mobile|CriOS/i;
            if (mobileRegex.test(navigator.userAgent || navigator.vendor || window.opera)) {
                this.isMobile = true;
            }
        } catch (e) {}
        

        if (this.isMobile && isNarrow) {
            this.$noResourceLead.classList.add("d-none");
            this.$noResourceBottom.classList.add("d-none");
        }
    }
    

    selector(name, all = false, parent = null) {
        const container = parent || document;
        const selector = `[selector="${name}"]`;
        
        return all 
            ? container.querySelectorAll(selector)
            : container.querySelector(selector);
    }
    

    saveOptions(resetStorage = false) {

        const optionsToSave = JSON.parse(JSON.stringify(this.options));
        optionsToSave.size.min = optionsToSave.size.min / 1024;
        optionsToSave.size.max = optionsToSave.size.max / 1024;
        
        return new Promise((resolve) => {
            chrome.storage.sync.set({ options: optionsToSave }).then(() => {
                const params = {};
                if (resetStorage) {
                    params.storageKey = this.storageKey;
                }
                

                chrome.runtime.sendMessage({
                    cmd: "RESET_OPTIONS",
                    parameter: params
                }, () => {
                    resolve();
                });
            });
        });
    }
    

    getOptions() {
        const processSize = (options) => {
            if (options?.size?.min) {
                options.size.min = 1024 * options.size.min;
                if (options.size.min < 0) options.size.min = 0;
            }
            if (options?.size?.max) {
                options.size.max = 1024 * options.size.max;
                if (options.size.max < 0) options.size.max = 0;
            }
        };
        
        return new Promise((resolve) => {
            try {
                chrome.storage.sync.get(["options"]).then(({ options }) => {
                    if (options) {
                        for (let key in this.options) {
                            if (options[key] !== undefined && key !== "lang") {
                                this.options[key] = options[key];
                            }
                        }
                    }
                    processSize(this.options);
                    resolve();
                });
            } catch (error) {
                processSize(this.options);
                resolve();
            }
        });
    }
    

    getLangDir() {
        return new Promise(async (resolve) => {
            let lang = await chrome.i18n.getUILanguage();
            
            if (lang) {
                this.langCode = lang;
            }
            
            lang = lang.toLowerCase();
            lang = lang.replace(/_/, "-");
            

            if (lang.includes("-") && !lang.startsWith("zh-")) {
                const baseLang = lang.split("-")[0];
                if (baseLang) {
                    lang = baseLang;
                }
            }
            

            lang = this.options.lang.indexOf(lang) < 0 ? "" : "/" + lang;
            
            resolve(lang);
        });
    }
    

    sizeConvert(size) {
        if (size < 1024) {
            return size + "B";
        } else if (size < 1048576) {
            return (size / 1024).toFixed(0) + "K";
        } else if (size < 1073741824) {
            return (size / 1048576).toFixed(0) + "M";
        } else {
            return (size / 1073741824).toFixed(2) + "G";
        }
    }


    creatRules(headers) {
        const rules = [];
        headers = headers || {};
        let hasOriginOrReferer = false;
        
        for (const name in headers) {
            const lowerName = name.toLowerCase();
            if (lowerName === "origin" || lowerName === "referer") {
                hasOriginOrReferer = true;
            }
            
            rules.push({
                header: name,
                operation: "set",
                value: headers[name]
            });
        }
        

        return hasOriginOrReferer ? rules : null;
    }
    

    setRules(rules, target) {
        const { ruleId } = this;
        
        return new Promise((resolve) => {
            try {
                const condition = {
                    domainType: "thirdParty",
                    resourceTypes: ["xmlhttprequest", "media"],
                    tabIds: [-1]
                };
                

                if (typeof target === "string") {
                    condition.urlFilter = target;
                }
                
                if (Array.isArray(target)) {
                    if (this.isRequestDomainsSupport()) {
                        condition.requestDomains = target;
                    } else {

                        const patterns = target.map(d => 
                            `(?:.*\\.)?${d.replace(/\./g, "\\.")}`
                        );
                        condition.regexFilter = `https?://(?:www\\.)?(${patterns.join("|")})(?:\\d+)?(?:/[^s]*)?`;
                    }
                }
                
                chrome.declarativeNetRequest.updateSessionRules({
                    removeRuleIds: [ruleId],
                    addRules: [{
                        id: ruleId,
                        priority: 1,
                        action: {
                            type: "modifyHeaders",
                            requestHeaders: rules
                        },
                        condition: condition
                    }]
                }, function() {
                    resolve(ruleId);
                });
            } catch (error) {
                resolve(0);
            }
        });
    }
    

    removeRules() {
        chrome.declarativeNetRequest.updateSessionRules({
            removeRuleIds: [this.ruleId]
        });
    }
    

    getTopLevelDomain(url) {
        const hostname = new URL(url).hostname;
        

        if (/^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)) {
            return hostname;
        }
        
        const parts = hostname.split(".");
        const length = parts.length;
        

        const specialSLDs = ["co", "com", "org", "net", "gov", "edu"];
        if (length >= 3 && specialSLDs.includes(parts[length - 2])) {
            return parts.slice(-3).join(".");
        }
        
        return parts.slice(-2).join(".");
    }
    

    isRequestDomainsSupport() {
        try {
            const match = navigator.userAgent.match(/Chrome\/(\d+)/);
            if (match && match[1]) {
                return parseInt(match[1], 10) >= 101;
            }
            return false;
        } catch (error) {
            return false;
        }
    }
    

    player(videoInfo, container, resolutionEl) {

        const video = document.createElement("video");
        video.playsInline = true;
        video.controls = true;
        video.style.maxWidth = "100%";
        container.appendChild(video);

        // Initialize Plyr player
        const player = new Plyr(video, {
            controls: ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'fullscreen'],
            autoplay: true,
            muted: false,
            clickToPlay: true
        });

// Old initialization code
// const video = document.createElement("video");
// video.autoplay = true;
// video.controls = true;
// video.style.maxWidth = "100%";
// container.appendChild(video);
        

        const rules = this.creatRules(videoInfo.headers);
        
 
        if (videoInfo.type === "hls") {
            if (Hls.isSupported()) {
                const domains = [];
                const hls = new Hls({ autoStartLoad: false });
                

                hls.on(Hls.Events.LEVEL_LOADED, async (event, data) => {
                    if (rules) {
                        let needUpdate = false;
                        for (const fragment of data.details.fragments) {
                            const domain = this.getTopLevelDomain(fragment.url);
                            if (!domains.includes(domain)) {
                                needUpdate = true;
                                domains.push(domain);
                            }
                        }
                        if (needUpdate) {
                            await this.setRules(rules, domains);
                        }
                    }
                    
                    if (!hls.allAudioTracks.length) {
                        hls.attachMedia(video);
                    }
                });
                

                hls.on(Hls.Events.AUDIO_TRACK_LOADED, async (event, data) => {
                    if (rules) {
                        let needUpdate = false;
                        for (const fragment of data.details.fragments) {
                            const domain = this.getTopLevelDomain(fragment.url);
                            if (!domains.includes(domain)) {
                                needUpdate = true;
                                domains.push(domain);
                            }
                        }
                        if (needUpdate) {
                            await this.setRules(rules, domains);
                        }
                    }
                    
                    if (!hls.media) {
                        hls.attachMedia(video);
                    }
                });
                

                hls.on(Hls.Events.DESTROYING, () => {
                    if (rules) {
                        this.removeRules();
                    }
                });
                

                hls.on(Hls.Events.MANIFEST_PARSED, async (event, data) => {
                    if (rules) {
                        let needUpdate = false;
                        

                        for (const level of data.levels) {
                            const domain = this.getTopLevelDomain(level.uri);
                            if (!domains.includes(domain)) {
                                needUpdate = true;
                                domains.push(domain);
                            }
                        }
                        

                        if (data.audioTracks.length && data.audio) {
                            for (const track of data.audioTracks) {
                                const domain = this.getTopLevelDomain(track.url);
                                if (!domains.includes(domain)) {
                                    needUpdate = true;
                                    domains.push(domain);
                                }
                            }
                        }
                        
                        if (needUpdate) {
                            await this.setRules(rules, domains);
                        }
                    }
                    

                    hls.startLoad();
                    

                    let maxWidth = 0, maxHeight = 0, maxBitrate = 0;
                    for (const level of hls.levels) {
                        const { bitrate, width, height } = level;
                        if (bitrate && width && height && bitrate > maxBitrate) {
                            maxBitrate = bitrate;
                            maxWidth = width;
                            maxHeight = height;
                        }
                    }
                    
                    if (maxWidth && maxHeight) {
                        resolutionEl.innerText = `${maxWidth} x ${maxHeight}`;
                    } else {
                        video.addEventListener("loadedmetadata", () => {
                            resolutionEl.innerText = `${video.videoWidth} x ${video.videoHeight}`;
                        });
                    }
                });
                

                if (rules) {
                    domains.push(this.getTopLevelDomain(videoInfo.url));
                    this.setRules(rules, domains).then(() => {
                        hls.loadSource(videoInfo.url);
                    });
                } else {
                    hls.loadSource(videoInfo.url);
                }
                
                return hls;
            }
        } else {

            video.addEventListener("loadedmetadata", () => {
                const width = video.videoWidth;
                const height = video.videoHeight;
                
                if (width && height) {
                    const quality = `${width} x ${height}`;
                    videoInfo.quality = quality;
                    resolutionEl.innerText = quality;
                }
            });
            
            if (rules) {
                this.setRules(rules, videoInfo.url).then(() => {
                    video.src = videoInfo.url;
                });
            } else {
                video.src = videoInfo.url;
            }
        }
        
        return null;
    }
    

    createTab(params, isRecord = false, type = null) {
        params.initiator = this.tab.url;
        params.title = this.tab.title.trim() || this.tab.url;
        
        chrome.storage.local.set({ queue: params }, () => {
            const { options, langDir } = this;
            let page = "bufferrecorder";
            
            if (!isRecord) {
                if (!type) return;
                page = type === "hls" ? "m3u8downloader" : "videodownloader";
            }
            

            if (this.langCode !== "zh-CN" || this.isMobile) {
                chrome.tabs.create({
                    url: `${options.site}${langDir}/${page}`,
                    index: this.tab.index + 1
                }, () => {
                    window.close();
                });
            } else {
                const path = `${langDir}/${page}`;
                const routerUrl = `${options.site}/router.html?path=${encodeURIComponent(path)}`;
                
                chrome.tabs.create({
                    url: routerUrl,
                    index: this.tab.index + 1
                }, () => {
                    window.close();
                });
            }
        });
    }


    itemCreate(videoInfo) {
        let hlsInstance = null;
        

        const $item = this.$item.cloneNode(true);
        

        const item = {
            requestId: videoInfo.requestId,
            detail: videoInfo,
            $item: $item
        };
        

        const $play = this.selector("play", false, $item);
        const $info = this.selector("info", false, $item);
        const $nameWrap = this.selector("name-wrap", false, $item);
        const $nameWidth = this.selector("name-width", false, $item);
        const $name = this.selector("name", false, $item);
        const $nameEllipsis = this.selector("name-ellipsis", false, $item);
        const $size = this.selector("size", false, $item);
        const $chevronDown = this.selector("chevron-down", false, $item);
        const $download = this.selector("download", false, $item);
        const $blocked = this.selector("blocked", false, $item);
        const $urlCollapse = this.selector("url-collapse", false, $item);
        const $url = this.selector("url", false, $item);
        const $urlClose = this.selector("url-close", false, $item);
        const $copy = this.selector("copy", false, $item);
        const $playerCollapse = this.selector("player-collapse", false, $item);
        const $resolution = this.selector("resolution", false, $item);
        const $player = this.selector("player", false, $item);
        const $playerClose = this.selector("player-close", false, $item);
        

        $info.setAttribute("title", videoInfo.name);
        $name.innerText = videoInfo.name;
        

        if (videoInfo.type === "hls") {
            $size.innerText = videoInfo.type.toUpperCase();
        } else {
            $size.innerText = `${videoInfo.type.toUpperCase()}/${this.sizeConvert(videoInfo.size)}`;
        }
        
        $url.innerText = videoInfo.url;
        

        this.$list.appendChild($item);
        

        if ($nameWidth.offsetWidth < $nameWrap.offsetWidth) {
            $nameWidth.classList.remove("h-100", "position-absolute", "top-0", "end-0");
            $nameEllipsis.remove();
        }
        

        const urlCollapse = new this.bootstrap.Collapse($urlCollapse, { toggle: false });
        const playerCollapse = new this.bootstrap.Collapse($playerCollapse, { toggle: false });
        

        $urlCollapse.addEventListener("hide.bs.collapse", () => {
            $chevronDown.classList.remove("transform-up");
        });
        
        $urlCollapse.addEventListener("show.bs.collapse", () => {
            $chevronDown.classList.add("transform-up");
            playerCollapse.hide();
        });
        

        $playerCollapse.addEventListener("hide.bs.collapse", () => {
            if (hlsInstance) {
                hlsInstance.destroy();
            }
            $player.firstElementChild.remove();
        });
        
        $playerCollapse.addEventListener("show.bs.collapse", () => {
            urlCollapse.hide();
        });
        

        $info.onclick = () => {

            for (const otherItem of this.items) {
                if (otherItem.requestId !== item.requestId) {
                    otherItem.urlCollapse.hide();
                }
            }
            urlCollapse.toggle();
        };
        

        $urlClose.onclick = () => urlCollapse.hide();
        

        $playerClose.onclick = () => playerCollapse.hide();
        

        $play.onclick = () => {

            for (const otherItem of this.items) {
                if (otherItem.requestId !== item.requestId) {
                    otherItem.playerCollapse.hide();
                }
            }
            
            if (!$playerCollapse.classList.contains("show")) {
                hlsInstance = this.player(videoInfo, $player, $resolution);
                playerCollapse.show();
            }
        };
        

        $download.onclick = () => {

            if (videoInfo.contentType.startsWith("audio")) {
                chrome.tabs.create({
                    url: videoInfo.url,
                    index: this.tab.index + 1
                });
                return;
            }
            

            chrome.storage.local.get(["tasks"], ({ tasks }) => {
                if (tasks) {
                    chrome.tabs.query({ currentWindow: true }).then((tabs) => {
                        const existingTask = tasks.find(task =>
                            tabs.some(tab =>
                                tab.id === task.tabId &&
                                tab.url.startsWith(this.options.site)
                            ) && task.url === videoInfo.url
                        );
                        
                        if (existingTask) {

                            chrome.tabs.update(existingTask.tabId, { active: true });
                        } else {
                            this.createTab(videoInfo, false, videoInfo.type);
                        }
                    });
                } else {
                    this.createTab(videoInfo, false, videoInfo.type);
                }
            });
        };
        

        $blocked.onclick = () => {
            const { options } = this;
            const { hostname } = new URL(videoInfo.url);
            
            const doBlock = () => {

                if (options.domain.indexOf(hostname) < 0) {

                    if (options.domain.length > 30) {
                        this.toast(this.lang("popup_item_block_error"), 4000, true);
                        return;
                    }
                    
                    options.domain.push(hostname);
                    
                    this.saveOptions(true).then(() => {

                        this.createOptionDomain(hostname);
                        

                        while (true) {
                            let found = true;
                            let index = 0;
                            
                            for (const item of this.items) {
                                if (new URL(item.detail.url).hostname === hostname) {
                                    item.$item.remove();
                                    this.items.splice(index, 1);
                                    found = false;
                                    break;
                                }
                                index++;
                            }
                            
                            if (found) break;
                        }
                        
                        this.updateBadge();
                        this.toast(this.lang("popup_item_block_success"));
                    });
                } else {
                    $item.remove();
                }
            };
            

            if (options.noAddDomainTip) {
                doBlock();
            } else {
                this.modal({
                    title: `${this.lang("popup_item_block_modal_title")}: <span class="text-danger text-decoration-underline">${hostname}</span>`,
                    btnConfirm: this.lang("popup_item_block_modal_btn_confirm"),
                    content: this.lang("popup_item_block_modal_content")
                }, (dontShowAgain) => {
                    options.noAddDomainTip = dontShowAgain;
                    doBlock();
                });
            }
        };
        

        $copy.onclick = () => {
            try {
                navigator.clipboard.writeText(videoInfo.url)
                    .then(() => {
                        this.toast(this.lang("popup_item_copy_success"));
                    })
                    .catch(() => {
                        this.toast(this.lang("popup_item_copy_error"), 4000, true);
                    });
            } catch (error) {
                this.toast(this.lang("popup_item_copy_error"), 4000, true);
            }
        };
        

        item.urlCollapse = urlCollapse;
        item.playerCollapse = playerCollapse;
        

        this.items.push(item);
        

        if (videoInfo.type !== "hls") {
            this.itemToggle($item, videoInfo.size);
        }
    }
    

    updateBadge() {
        let count = this.items.length;
        

        if (count === 0) {
            this.$container.classList.add("d-none");
            this.$empty.classList.remove("d-none");
        }
        

        const text = count > 0 ? count.toString() : "";
        chrome.action.setBadgeText({ text: text, tabId: this.tab.id });
        
        try {
            chrome.action.setBadgeTextColor({ color: "#FFFFFF" });
            chrome.action.setBadgeBackgroundColor({ color: "#FF0000" });
        } catch (error) {}
    }
    

    toast(message, duration = 3000, isError = false) {

        const container = document.createElement("div");
        container.style.zIndex = 99999;
        container.className = "w-100 h-100 fixed-top d-flex justify-content-center align-items-start pt-5 pe-none";
        

        const toast = document.createElement("div");
        toast.className = "toast align-items-center border-0 text-white pe-auto";
        
        const content = document.createElement("div");
        content.className = "d-flex";
        
        const body = document.createElement("div");
        body.className = "toast-body";
        body.innerText = message;
        
        const closeBtn = document.createElement("button");
        closeBtn.className = "btn-close btn-close-white me-2 m-auto";
        

        if (isError) {
            const errorIcon = document.createElement("span");
            errorIcon.className = "text-danger-emphasis";
            content.appendChild(errorIcon);
            toast.classList.add("bg-danger");
        } else {
            toast.classList.add("bg-success");
        }
        
        container.appendChild(toast);
        toast.appendChild(content);
        content.appendChild(body);
        content.appendChild(closeBtn);
        document.body.appendChild(container);
        

        const bsToast = new this.bootstrap.Toast(toast);
        bsToast.show();
        

        toast.addEventListener("hidden.bs.toast", () => {
            closeBtn.onclick = null;
            bsToast.dispose();
            container.remove();
        });
        
        closeBtn.onclick = () => bsToast.hide();
        

        setTimeout(() => {
            bsToast.hide();
        }, duration);
    }
    
    modal(config = null, showKeepDefault = false, callback = () => {}) {
        const tooltips = [];
        

        const modal = document.createElement("div");
        modal.className = "modal fade";
        modal.setAttribute("tabindex", "-1");
        
        const dialog = document.createElement("div");
        dialog.className = "modal-dialog";
        modal.appendChild(dialog);
        
        const content = document.createElement("div");
        content.className = "modal-content";
        dialog.appendChild(content);
        

        const header = document.createElement("div");
        header.className = "modal-header py-3";
        header.innerHTML = `<h3 class="modal-title fs-6">${this.lang("popup_record_mode")}</h3><button type="button" class="btn-close" data-bs-dismiss="modal"></button>`;
        content.appendChild(header);
        

        const body = document.createElement("div");
        body.className = "modal-body";
        
        const modeContainer = document.createElement("div");
        modeContainer.className = "d-flex justify-content-center align-items-center mb-3";
        body.appendChild(modeContainer);
        
        const errorTip = document.createElement("div");
        errorTip.className = "d-none text-center text-danger py-1";
        errorTip.innerText = this.lang("popup_record_mode_error_tips");
        body.appendChild(errorTip);
        
        const modes = [
            {
                labelText: this.lang("popup_record_mode_mse"),
                tooltip: this.lang("popup_record_mode_mse_tooltip"),
                value: "mse"
            }
        ];
        
        for (const mode of modes) {
            const label = document.createElement("label");
            label.className = "d-flex align-items-center mx-1";
            
            const radio = document.createElement("input");
            radio.className = "form-check-input mt-0 me-1 fs-4";
            radio.type = "radio";
            radio.name = "recMode";
            radio.value = mode.value;
            
            if (config === mode.value) {
                radio.checked = true;
            }
            
            const text = document.createElement("span");
            text.innerText = mode.labelText;
            
            const tooltipIcon = document.createElement("span");
            tooltipIcon.className = "px-1";
            tooltipIcon.dataset.bsToggle = "tooltip";
            tooltipIcon.dataset.bsTitle = mode.tooltip;
            tooltipIcon.innerHTML = '<i class="bi bi-question-circle"></i>';
            
            label.appendChild(radio);
            label.appendChild(text);
            label.appendChild(tooltipIcon);
            modeContainer.appendChild(label);
            
            tooltips.push(new this.bootstrap.Tooltip(tooltipIcon));
            
            radio.onclick = () => {
                errorTip.classList.add("d-none");
            };
            
            mode.input = radio;
        }
        
        content.appendChild(body);
        

        const footer = document.createElement("div");
        footer.className = "modal-footer d-flex justify-content-between align-items-center";
        content.appendChild(footer);
        
        const defaultLabel = document.createElement("label");
        defaultLabel.className = "form-switch ps-0 d-flex justify-content-start align-items-center pointer";
        
        const defaultCheckbox = document.createElement("input");
        defaultCheckbox.className = "form-check-input mt-0 ms-0 me-1 fs-4";
        defaultCheckbox.name = "recDefault";
        defaultCheckbox.type = "checkbox";
        
        if (showKeepDefault) {
            defaultCheckbox.checked = true;
        }
        
        const defaultText = document.createElement("span");
        defaultText.innerText = this.lang("popup_record_mode_default");
        
        const defaultTooltip = document.createElement("span");
        defaultTooltip.className = "px-1";
        defaultTooltip.dataset.bsToggle = "tooltip";
        defaultTooltip.dataset.bsTitle = this.lang("popup_record_mode_default_tooltip");
        defaultTooltip.innerHTML = '<i class="bi bi-question-circle"></i>';
        
        tooltips.push(new this.bootstrap.Tooltip(defaultTooltip));
        
        defaultLabel.appendChild(defaultCheckbox);
        defaultLabel.appendChild(defaultText);
        defaultLabel.appendChild(defaultTooltip);
        footer.appendChild(defaultLabel);
        

        const startBtn = document.createElement("button");
        startBtn.className = "btn btn-primary";
        startBtn.innerText = this.lang("popup_record_start");
        footer.appendChild(startBtn);
        
        document.body.appendChild(modal);
        

        const bsModal = new this.bootstrap.Modal(modal);
        bsModal.show();
        

        modal.addEventListener("hidden.bs.modal", () => {
            for (const tooltip of tooltips) {
                tooltip.dispose();
            }
            for (const mode of modes) {
                mode.input.onclick = null;
            }
            startBtn.onclick = null;
            bsModal.dispose();
            modal.remove();
        });
        

        startBtn.onclick = () => {
            const selectedMode = modes.find(m => m.input.checked);
            
            if (!selectedMode) {
                errorTip.classList.remove("d-none");
                return;
            }
            
            const mode = selectedMode.input.value;
            const keepDefault = defaultCheckbox.checked;
            
            callback(mode, keepDefault);
            bsModal.hide();
        };
    }
    

    lang(key) {
        return chrome.i18n.getMessage(key);
    }
}


const isNarrowScreen = (() => {
    const main = document.getElementById("main");
    
    if (main.offsetWidth > document.body.offsetWidth + 10) {
        main.style.width = "100%";
        

        const style = document.createElement("style");
        document.head.appendChild(style);
        style.sheet.insertRule(".btn-download {min-width: 0 !important;}");
        
        return true;
    }
    
    return false;
})();


const popup = new Popup();
popup.init(isNarrowScreen);


chrome.runtime.connect({ name: "POPUP" });
