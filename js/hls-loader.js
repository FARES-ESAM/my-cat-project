
const bootstrap = window.bootstrap;
const baseURL = document?.currentScript?.src;

const MODULE_PATH = {
    OPTIONS: './modules/options.js',
    HLS: './modules/hls.es.js',
    HLS_WORKER: new URL('modules/web-worker.js', baseURL).href,
    ISO_BOXER: './modules/iso-boxer.js',
    SAVEAS: './modules/saveAs.js',
    FFMPEG: './modules/ffmpeg/index.js',
    HLS_DECRYPTER: './modules/hls-decrypter.js',
    DECRYPTER_WORKER: new URL('modules/decrypter-worker.js', baseURL).href
};


const lang = (key) => {
    if (typeof window.FVLANG !== 'object' || window.FVLANG[key] === undefined) {
        return key;
    }
    return window.FVLANG[key];
};




class Panel {
    constructor(panelElement, controller) {
        this.ctrl = controller;
        this.$panel = panelElement;

        this.$noDate = this.selector('no-data');
        this.$hasDate = this.selector('has-data');
        this.$fileIcon = this.selector('file-icon');
        this.$fileIconText = this.selector('file-icon-text');
        this.$quality = this.selector('quality');
        this.$qualityDropdown = this.selector('quality-dropdown');
        this.$openSource = this.selector('open-source');
        this.$filename = this.selector('filename');
        this.$filenameInput = this.selector('filename-input');
        this.$rename = this.selector('rename');
        this.$renameConfirm = this.selector('rename-confirm');
        this.$progress = this.selector('progress');
        this.$chunksCompleted = this.selector('chunks-completed');
        this.$chunks = this.selector('chunks');
        this.$size = this.selector('size');
        this.$speed = this.selector('speed');
        this.$duration = this.selector('duration');
        this.$cancel = this.selector('cancel');
        this.$start = this.selector('start');
        this.$pause = this.selector('pause');
        this.$save = this.selector('save');
        this.$saveDownloaded = this.selector('save-downloaded');
        this.$options = this.selector('options');
        this.$downloadsList = this.selector('downloads-list');
        this.$stop = this.selector('stop');
        this.$collapseOption = this.selector('collapse-option');
        this.$tabProgress = this.selector('tab-progress');
        this.$autoSave = this.selector('auto-save');
        this.$clearCache = this.selector('clear-cache');
        this.$resolution = this.selector('resolution');
        this.$defaultResolution = this.selector('default-resolution');
        this.$filenameType = this.selector('filename-type', true);
        this.$optionsClose = this.selector('options-close');
        this.$errorPause = this.selector('error-pause');
        this.$requestErrorDetail = this.selector('request-error-detail');
        this.$singleThread = this.selector('single-thread');
        this.$error = this.selector('error');
        this.$errorBox = this.selector('error-box');
        this.$clearCacheStatus = this.selector('clear-cache-status');
        this.$clearCacheTimer = this.selector('clear-cache-timer');
        this.$clearCacheEnd = this.selector('clear-cache-end');
        this.$liveSaveModal = this.selector('live-save-modal');
        this.$preview = this.selector('preview');
        this.$previewVideo = this.selector('preview-video');
        this.$optionThreads = this.selector('option-threads');
        this.$threads = this.selector('thread', true);
        this.$previewSwitch = this.selector('preview-switch');
        this.$files = this.selector('files');
        this.$filesPart = this.selector('files-part');
        this.$partTips = this.selector('part-tips');
        this.$errorFrags = this.selector('error-frags');
        this.$errorFragsRow = this.selector('error-frags-row');
        this.$errorRetry = this.selector('error-retry');
        this.$errorSkip = this.selector('error-skip');
        
        this.clearCacheTimer = null;
        this.tabTitle = document.title;
        this.partTipsShow = false;
    }


    selector(name, all = false) {
        const query = `[selector="${name}"]`;
        return all 
            ? this.$panel.querySelectorAll(query) 
            : this.$panel.querySelector(query);
    }

    async init() {
        const { options, filename, hasData, initiator } = this.ctrl;
        
        return new Promise((resolve) => {
            if (!hasData) {
                this.$noDate.classList.remove('d-none');
                this.$hasDate.classList.add('d-none');
                resolve();
                return;
            }
            
            this.$noDate.remove();
            this.$hasDate.classList.remove('d-none');
            

            if (initiator) {
                this.$openSource.onclick = () => {
                    this.ctrl.sendMessage('OPEN_INITIATOR', { initiator }, false);
                };
                this.show(this.$openSource);
            }
            

            this.$filename.innerText = filename;
            this.$filenameInput.value = filename;

            this.$filenameType.forEach(el => {
                el.checked = options.filenameType === el.value;
            });
            

            this.hide(this.$save, this.$saveDownloaded);
            this.$start.disabled = true;
            this.$pause.disabled = true;
            

            this.$autoSave.checked = options.autoSave;
            this.$clearCache.checked = options.clearCache;
            this.$tabProgress.checked = options.tabProgress;
            this.$previewSwitch.checked = options.preview;

            this.previewToggle(options.preview);
            this.$previewVideo.classList.add('bg-black');
            

            this.$threads.forEach(el => {
                const thread = parseInt(el.getAttribute('data-thread'));
                if (thread > 3) {
                    el.remove();
                } else if (options.threads === thread) {
                    el.classList.add('text-danger');
                } else {
                    el.classList.remove('text-danger');
                }
            });
            

            this.$panel.querySelectorAll('.tooltip-toggle').forEach(el => {
                new bootstrap.Tooltip(el, { trigger: 'hover' });
            });
            

            const collapse = new bootstrap.Collapse(this.$collapseOption, { toggle: false });
            this.$options.onclick = () => collapse.toggle();
            this.$optionsClose.onclick = () => collapse.hide();
            

            this.fileProgress();
            this.loadEvent();
            resolve();
        });
    }


    loadEvent() {

        this.$rename.onclick = () => {
            this.hide(this.$filename, this.$rename);
            this.show(this.$filenameInput, this.$renameConfirm);
        };
        
        this.$filenameInput.onblur = () => {
            const value = this.$filenameInput.value.trim();
            if (value) {
                this.ctrl.filename = value;
                this.show(this.$filename, this.$rename);
                this.hide(this.$filenameInput, this.$renameConfirm);
                this.ctrl.nameConvert();
                this.$filename.innerText = this.ctrl.filename;
                this.$filenameInput.value = this.ctrl.filename;
            } else {
                this.$filenameInput.focus();
            }
        };
        
        this.$filenameInput.onkeydown = (e) => {
            if (e.key === 'Enter') {
                this.$filenameInput.blur();
            }
        };
        

        this.$cancel.onclick = () => {
            this.modal({
                title: lang('cancel_modal_title'),
                btnCancel: lang('cancel_modal_close'),
                btnConfirm: lang('cancel_modal_confirm'),
                content: lang('cancel_modal_content')
            }, () => {
                this.setError('Task canceled!');
                this.ctrl.hls.stopLoad();
                this.ctrl.clearData();
                this.ctrl.hls.destroy();
            });
        };
        

        this.$saveDownloaded.onclick = () => {
            this.ctrl.saveLoaded();
        };
        

        this.$save.onclick = () => {
            const { result, options } = this.ctrl;
            const size = result.size;
            this.ctrl.save(result).then(() => {
                if (options.clearCache) {
                    this.clearCache();
                }
                const event = new CustomEvent('reviewToast', {
                    detail: { size }
                });
                document.dispatchEvent(event);
            });
        };
        

        this.$pause.onclick = () => {
            this.setPause();
            this.ctrl.isPause = true;
        };
        

        this.$start.onclick = () => {
            this.setStart();
            this.ctrl.isPause = false;
            this.ctrl.fetcher.fLoader();
        };
        

        this.$stop.onclick = () => {
            this.ctrl.isStop = true;
            this.ctrl.hls.stopLoad();
            
            if (this.ctrl.fetcher.fragments.some(f => !f.loaded)) {
                this.ctrl.loading = this.loading();
                setTimeout(() => {
                    if (!this.ctrl.isCompleted) {
                        this.ctrl.completed();
                    }
                }, 10000);
            } else {
                this.ctrl.completed();
            }
        };
        

        this.$downloadsList.onclick = () => {
            this.ctrl.sendMessage('OPEN_DOWNLOADS', {}, false);
        };
        

        this.$autoSave.onclick = () => {
            this.ctrl.options.autoSave = this.$autoSave.checked;
        };
        

        this.$clearCache.onclick = () => {
            this.ctrl.options.clearCache = this.$clearCache.checked;
        };

        this.$tabProgress.onclick = () => {
            const { options } = this.ctrl;
            options.tabProgress = this.$tabProgress.checked;
            if (!options.tabProgress) {
                document.title = this.tabTitle;
            }
        };
        

        this.$defaultResolution.onclick = () => {
            if (this.$defaultResolution.checked) {
                const idx = this.$resolution.selectedIndex;
                const text = this.$resolution.options[idx].text;
                const match = text ? text.match(/\d+x\d+/) : null;
                if (match) {
                    this.ctrl.options.defaultResolution = match[0];
                }
            } else {
                this.ctrl.options.defaultResolution = null;
            }
        };
        

        this.$filenameType.forEach(el => {
            el.onclick = () => {
                const { options } = this.ctrl;
                const type = el.value;
                options.filenameType = type;
                const newName = type === 'title' ? this.ctrl.title : this.ctrl.name;
                this.ctrl.filename = newName;
                this.$filename.innerText = newName;
                this.$filenameInput.value = newName;
            };
        });

        this.$previewSwitch.onclick = () => {
            const { options } = this.ctrl;
            options.preview = this.$previewSwitch.checked;
            this.previewToggle(options.preview);
        };
        

        this.$threads.forEach(el => {
            el.onclick = () => {
                const { options } = this.ctrl;
                const thread = parseInt(el.getAttribute('data-thread'));
                if (options.threads !== thread) {
                    options.threads = thread;
                    this.$threads.forEach(other => {
                        const otherThread = parseInt(other.getAttribute('data-thread'));
                        if (thread !== otherThread) {
                            other.classList.remove('text-danger');
                        } else {
                            other.classList.add('text-danger');
                        }
                    });
                }
            };
        });
        

        this.$singleThread.onclick = () => {
            this.ctrl.fetcher.singleThread = true;
            this.ctrl.fetcher.errorNums = 0;
            this.setStart();
            this.ctrl.isPause = false;
            this.ctrl.fetcher.fLoader();
        };
    }


    show(...elements) {
        for (let i = 0; i < elements.length; i++) {
            elements[i]?.classList?.remove('d-none');
        }
    }


    hide(...elements) {
        for (let i = 0; i < elements.length; i++) {
            elements[i]?.classList?.add('d-none');
        }
    }


    sizeConvert(bytes) {
        if (bytes < 1024) {
            return bytes + 'B';
        } else if (bytes < 1048576) {
            return (bytes / 1024).toFixed(2) + 'K';
        } else if (bytes < 1073741824) {
            return (bytes / 1048576).toFixed(2) + 'M';
        } else {
            return (bytes / 1073741824).toFixed(2) + 'G';
        }
    }


    seconds2Time(seconds) {
        seconds = Math.round(seconds);
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        
        return h.toString().padStart(2, '0') + ':' +
               m.toString().padStart(2, '0') + ':' +
               s.toString().padStart(2, '0');
    }


    setProgress() {
        const { fragCount, fragLoaded, options, isPause } = this.ctrl;
        const percent = ((100 * fragLoaded) / fragCount.total).toFixed(2);
        
        this.$progress.style.width = percent + '%';
        this.$progress.innerHTML = percent + '%';
        
        if (options.tabProgress && !isPause) {
            document.title = '[' + percent + '%] ' + this.tabTitle;
        }
    }


    setLoadedSize(size) {
        this.$size.innerText = this.sizeConvert(size);
    }


    setSpeed(speed) {
        if (speed < 1024) {
            speed += 'Byte/s';
        } else if (speed < 1048576) {
            speed = (speed / 1024).toFixed(0) + 'KB/s';
        } else {
            speed = (speed / 1048576).toFixed(2);
            if (speed > 99) speed = 99;
            speed += 'MB/s';
        }
        this.$speed.innerText = speed;
    }

    setChunks(total) {
        this.$chunks.innerHTML = total;
    }


    setChunksCompleted(completed) {
        this.$chunksCompleted.innerHTML = completed;
    }


    setDuration(duration) {
        this.$duration.innerText = this.seconds2Time(duration);
    }


    setLiveDuration(duration) {
        const { options } = this.ctrl;
        const timeStr = this.seconds2Time(duration);
        this.$duration.innerText = timeStr;
        if (options.tabProgress) {
            document.title = '[' + timeStr + '] ' + this.tabTitle;
        }
    }



    setPreview(url) {
        this.$previewVideo.src = url;
    }


    previewToggle(show = false) {
        if (show) {
            this.show(this.$preview);
            this.hide(this.$fileIcon);
        } else {
            this.hide(this.$preview);
            this.show(this.$fileIcon);
        }
    }


    fileProgress() {
        const wrapper = document.createElement('div');
        wrapper.classList.add('text-center', 'py-2', 'd-none');
        wrapper.innerHTML = '<span class="spinner-border spinner-border-sm"></span> <span>Creating mp4 file...</span>';
        
        const progressEl = document.createElement('span');
        wrapper.appendChild(progressEl);
        
        this.$fileProgress = progressEl;
        this.$fileProgressWrap = wrapper;
        this.$progress.parentElement.insertAdjacentElement('afterend', wrapper);
    }


    setFileProgress(progress) {
        if (this.$fileProgressWrap.classList.contains('d-none')) {
            this.show(this.$fileProgressWrap);
            this.$pause.disabled = true;
            this.$start.disabled = true;
            this.$stop.disabled = true;
            this.$cancel.disabled = true;
        }
        progress = Math.round(100 * progress);
        this.$fileProgress.innerText = progress + '%';
    }


    setFileProgressEnd() {
        this.hide(this.$fileProgressWrap);
        this.$pause.disabled = false;
        this.$start.disabled = false;
        this.$stop.disabled = false;
        this.$cancel.disabled = false;
    }


    setPause(showError = false) {
        this.$progress.classList.add('bg-warning', 'progress-bar-striped');
        this.$progress.classList.remove('bg-success');
        this.hide(this.$pause);
        this.show(this.$start);
        
        if (showError) {
            this.show(this.$errorPause);
        }
        
        if (this.ctrl.loadedSize > 512) {
            this.show(this.$saveDownloaded);
        }
        
        this.$pause.disabled = true;
        this.$start.disabled = false;
        
        if (this.ctrl.options.tabProgress) {
            document.title = '[' + lang('paused') + '] ' + this.tabTitle;
        }
    }


    setStart() {
        this.$progress.classList.remove('bg-warning', 'bg-success', 'bg-danger');
        this.$progress.classList.add('progress-bar-striped');
        this.show(this.$pause);
        this.hide(this.$start, this.$save, this.$errorBox, this.$saveDownloaded, this.$errorPause, this.$errorFrags);
        
        this.$cancel.disabled = false;
        this.$pause.disabled = false;
        this.$start.disabled = true;
        this.$errorFragsRow.innerHTML = '';
        
        if (this.ctrl.options.tabProgress) {
            document.title = '[' + lang('downloading') + '] ' + this.tabTitle;
        }
    }


    setCompleted() {
        this.show(this.$save);
        this.hide(this.$start, this.$pause, this.$stop, this.$saveDownloaded, this.$errorFrags);
        
        this.$progress.classList.add('bg-success');
        this.$progress.classList.remove('progress-bar-striped', 'bg-warning');
        
        if (this.ctrl.options.tabProgress) {
            document.title = '[' + lang('completed') + '] ' + this.tabTitle;
        }
        
        if (this.ctrl.live) {
            this.$progress.innerHTML = lang('completed');
        }
    }


    setLiveStart() {
        this.$progress.classList.remove('bg-warning', 'bg-success', 'bg-danger');
        this.$progress.classList.add('progress-bar-striped');
        
        this.$quality.innerHTML = 'LIVE';
        this.$quality.classList.add('text-bg-purple', 'fw-bold');
        this.$progress.style.width = '100%';
        this.$progress.innerHTML = '<div class="d-flex justify-content-center align-items-center"><span class="spinner-grow spinner-grow-sm text-warning me-1" role="status"></span><span>Live Recording</span></div>';
        
        if (this.ctrl.options.tabProgress) {
            document.title = '[' + lang('downloading') + '] ' + this.tabTitle;
        }
    }


    setError(message) {
        this.$cancel.disabled = true;
        this.$start.disabled = true;
        this.$pause.disabled = true;
        
        this.hide(this.$save, this.$saveDownloaded, this.$clearCacheStatus, this.$clearCacheEnd);
        this.show(this.$errorBox);
        
        this.$errorBox.innerHTML = 'Error: ' + message;
        this.$progress.classList.add('bg-danger');
        this.$progress.classList.remove('progress-bar-striped', 'progress-bar-animated');
        
        if (this.ctrl.options.tabProgress) {
            document.title = '[' + lang('failed') + '] ' + this.tabTitle;
        }
        
        if (this.clearCacheTimer) {
            clearInterval(this.clearCacheTimer);
            this.clearCacheTimer = null;
        }
        
        this.ctrl.loadingRemove();
        
        if (this.ctrl.live) {
            this.$progress.innerHTML = '<div class="d-flex justify-content-center align-items-center"><span>' + lang('failed') + '</span></div>';
            this.$stop.disabled = true;
        }
    }


    errorFrags(fragments) {
        this.show(this.$errorFrags);
        
        for (const frag of fragments) {
            const row = document.createElement('div');
            row.className = 'row';
            
            // 分片序号
            const snCol = document.createElement('div');
            snCol.className = 'col-1';
            snCol.innerHTML = '<span class="badge text-bg-warning fw-light w-100">SN' + frag.sn + '</span>';
            row.appendChild(snCol);
            
            // URL
            const urlCol = document.createElement('div');
            urlCol.className = 'col-10';
            const urlText = document.createElement('div');
            urlText.className = 'text-truncate';
            urlText.textContent = frag.url;
            urlCol.appendChild(urlText);
            row.appendChild(urlCol);
            

            const statusCol = document.createElement('div');
            statusCol.className = 'col-1 text-end';
            row.appendChild(statusCol);
            
            const { error } = frag;
            const { code, text } = error;
            
            const errorText = document.createElement('span');
            errorText.className = 'pe-1';
            errorText.textContent = code || text;
            
            const loadingIcon = document.createElement('span');
            loadingIcon.className = 'spinner-border spinner-border-sm pe-1 d-none';
            
            const successIcon = document.createElement('span');
            successIcon.className = 'text-success pe-1 d-none';
            successIcon.innerHTML = '<i class="bi bi-check-circle-fill"></i>';
            
            const errorIcon = document.createElement('span');
            errorIcon.className = 'text-danger pe-1 d-none';
            errorIcon.innerHTML = '<i class="bi bi-x-circle-fill"></i>';
            
            statusCol.appendChild(errorText);
            statusCol.appendChild(loadingIcon);
            statusCol.appendChild(successIcon);
            statusCol.appendChild(errorIcon);
            

            error.$row = row;
            error.onsuccess = () => {
                this.show(successIcon);
                this.hide(errorText, loadingIcon, errorIcon);
                urlText.classList.add('text-success');
                urlText.classList.remove('text-danger');
            };
            error.onerror = () => {
                this.show(errorIcon);
                this.hide(errorText, loadingIcon, successIcon);
                urlText.classList.add('text-danger');
            };
            error.onloading = () => {
                this.show(loadingIcon);
                this.hide(errorText, errorIcon, successIcon);
            };
            
            this.$errorFragsRow.appendChild(row);
        }
        

        this.$errorRetry.onclick = () => {
            this.$errorRetry.disabled = true;
            this.ctrl.fetcher.errorRetry().then(() => {
                this.$errorRetry.disabled = false;
            });
        };
        

        this.$errorSkip.onclick = () => {
            this.ctrl.fetcher.errorRetryCancel = true;
            this.ctrl.isCompleted = false;
            this.ctrl.completed(true);
            this.hide(this.$errorFrags);
        };
    }


    setResolution(selectedIndex) {
        const { levels } = this.ctrl.hls;
        const dropdown = document.createElement('ul');
        dropdown.className = 'dropdown-menu dropdown-menu-dark dropdown-menu-end';
        this.$qualityDropdown.appendChild(dropdown);
        
        const dropdownInstance = new bootstrap.Dropdown(dropdown, {
            autoClose: true,
            offset: [0, 26],
            display: 'static'
        });
        

        dropdown.addEventListener('show.bs.dropdown', () => {
            document.body.onclick = (e) => {
                if (!e.target.classList.contains('dropdown-item') && e.target !== this.$quality) {
                    dropdownInstance.hide();
                }
            };
        });
        
        dropdown.addEventListener('hide.bs.dropdown', () => {
            document.body.onclick = null;
        });
        
        if (levels.length > 1) {
            this.$quality.onclick = () => {
                dropdownInstance.toggle();
            };
        }
        
        const updateQuality = (index, text) => {
            this.$quality.innerHTML = text + ' <i class="bi bi-chevron-down"></i>';
            const items = dropdown.querySelectorAll('.dropdown-item');
            items.forEach(item => item.classList.remove('active'));
            items[index]?.classList.add('active');
            this.$quality.style.cursor = 'pointer';
        };
        

        for (let i = 0; i < levels.length; i++) {
            const level = levels[i];
            const { width, height } = level;
            
            let label = null;
            if (width && height) {
                label = width + 'x' + height;
            } else if (level.bitrate) {
                label = 'Bitrate-' + level.bitrate;
            }
            
            if (!label) continue;
            
            const isSelected = selectedIndex === i;
            
            // 下拉菜单项
            const li = document.createElement('li');
            li.className = 'cursor-pointer';
            const a = document.createElement('a');
            a.className = 'dropdown-item';
            a.innerText = label;
            if (isSelected) {
                a.classList.add('active');
                this.defaultResolutionSwitch(label);
            }
            li.appendChild(a);
            li.onclick = () => {
                this.$resolution.selectedIndex = i;
                const event = new Event('change');
                this.$resolution.dispatchEvent(event);
                dropdownInstance.hide();
            };
            dropdown.appendChild(li);
            
            if (isSelected) {
                updateQuality(i, label);
            }

            const option = document.createElement('option');
            option.value = i;
            option.selected = isSelected;
            option.innerHTML = label;
            if (this.$resolution.disabled) {
                this.$resolution.disabled = false;
                this.$resolution.innerHTML = '';
            }
            this.$resolution.appendChild(option);
        }
        

        this.$resolution.onchange = () => {
            const index = parseInt(this.$resolution.value);
            const text = this.$resolution.options[this.$resolution.selectedIndex].text;
            updateQuality(index, text);
            this.defaultResolutionSwitch(text);
            this.ctrl.switchLevel(index);
        };
    }


    switchResolution(index) {
        if (parseInt(this.$resolution.value) !== index) {
            this.$resolution.selectedIndex = index;
            const text = this.$resolution.options[this.$resolution.selectedIndex].text;
            this.defaultResolutionSwitch(text);
            
            const items = this.$qualityDropdown.querySelectorAll('a.dropdown-item');
            for (let i = 0; i < items.length; i++) {
                if (i === index) {
                    items[i].classList.add('active');
                } else {
                    items[i].classList.remove('active');
                }
            }
        }
    }


    setRealResolution(resolution) {
        this.$quality.innerHTML = resolution + ' <i class="bi bi-chevron-down"></i>';
        
        const dropdown = this.$quality.nextElementSibling;
        if (dropdown && dropdown.nodeName === 'UL') {
            const activeItem = dropdown.querySelector('a.active');
            if (activeItem && !activeItem.textContent.trim()) {
                activeItem.innerHTML = resolution;
            }
        }
        
        const selectedOption = this.$resolution.querySelector('option:checked');
        if (selectedOption) {
            if (!selectedOption.textContent.trim()) {
                selectedOption.innerHTML = resolution;
            }
        } else {
            const option = document.createElement('option');
            option.innerHTML = resolution;
            option.selected = true;
            this.$resolution.appendChild(option);
        }
    }


    defaultResolutionSwitch(text) {
        let checked = false;
        let disabled = false;
        
        if (/\d+x\d+/.test(text)) {
            const defaultRes = this.ctrl.options.defaultResolution;
            if (defaultRes && text.includes(defaultRes)) {
                checked = true;
            }
        } else {
            disabled = true;
        }
        
        this.$defaultResolution.checked = checked;
        this.$defaultResolution.disabled = disabled;
    }


    createPart(filename, partIndex, duration, size) {
        const partName = 'Part-' + partIndex;
        

        if (filename.toLowerCase().endsWith('.m3u8') || 
            filename.toLowerCase().endsWith('.m3u')) {
            const parts = filename.split('.');
            parts.splice(-1, 1);
            filename = parts.join('.');
        }
        filename = filename + '-Part' + partIndex + '.mp4';
        

        const partEl = this.$filesPart.cloneNode(true);
        const nameEl = partEl.querySelector('[selector="part-name"]');
        const sizeEl = partEl.querySelector('[selector="part-size"]');
        const durationEl = partEl.querySelector('[selector="part-duration"]');
        const saveBtn = partEl.querySelector('[selector="part-save"]');
        const iconEl = partEl.querySelector('[selector="part-icon"]');
        const loadingEl = partEl.querySelector('[selector="part-loading"]');
        
        nameEl.innerHTML = partName;
        sizeEl.innerHTML = this.sizeConvert(size);
        durationEl.innerHTML = this.seconds2Time(duration);
        partEl.classList.remove('d-none');
        this.$files.appendChild(partEl);
        

        return (blob) => {
            if (blob) {
                iconEl.classList.remove('opacity-0');
                loadingEl.remove();
                saveBtn.disabled = false;
                saveBtn.onclick = () => {
                    this.ctrl.modules.saveAs(blob, filename).then(() => {
                        saveBtn.onclick = null;
                        partEl.classList.add('opacity-50', 'pe-none');
                        this.showDownloadsList();
                    });
                };
                
                if (!this.partTipsShow) {
                    this.partTipsShow = true;
                    this.show(this.$partTips);
                }
            } else {
                partEl.remove();
            }
        };
    }


    showDownloadsList() {
        const { userAgent } = navigator;
        if (/Chrome\/[\d.]+/i.test(userAgent) ||
            /Edge\/[\d.]+/i.test(userAgent) ||
            /Opera\/[\d.]+/i.test(userAgent) ||
            /Brave\/[\d.]+/i.test(userAgent)) {
            this.$downloadsList.classList.remove('d-none');
        } else {
            this.$downloadsList.classList.add('d-none');
        }
    }

    clearCache() {
        if (!this.ctrl.options.clearCache) return;
        if (this.clearCacheTimer) return;
        
        this.show(this.$clearCacheStatus);
        let countdown = 60;
        
        this.clearCacheTimer = setInterval(() => {
            if (countdown < 0) {
                this.hide(this.$clearCacheStatus);
                this.show(this.$clearCacheEnd);
                clearInterval(this.clearCacheTimer);
                this.clearCacheTimer = 1;
                this.$save.disabled = true;
                this.$cancel.disabled = true;
                if (this.ctrl.result) {
                    this.ctrl.result = null;
                }
                return;
            }
            this.$clearCacheTimer.innerText = countdown;
            countdown--;
        }, 1000);
    }


    modal(options = {}, callback = () => {}) {
        if (typeof options.title !== 'string') options.title = 'Tip';
        if (typeof options.btnCancel !== 'string') options.btnCancel = 'Cancel';
        if (typeof options.btnConfirm !== 'string') options.btnConfirm = 'Confirm';
        if (typeof options.content !== 'string') options.content = 'Content';
        
        const { title, btnCancel, btnConfirm, content } = options;
        
        const modalEl = document.createElement('div');
        modalEl.className = 'modal fade';
        modalEl.setAttribute('tabindex', '-1');
        modalEl.setAttribute('data-bs-delay', '{"show":150,"hide":150}');
        
        const dialog = document.createElement('div');
        dialog.className = 'modal-dialog';
        modalEl.appendChild(dialog);
        
        const modalContent = document.createElement('div');
        modalContent.className = 'modal-content';
        dialog.appendChild(modalContent);
        
        const header = document.createElement('div');
        header.className = 'modal-header py-3';
        header.innerHTML = '<h3 class="modal-title fs-6">' + title + '</h3><button type="button" class="btn-close" data-bs-dismiss="modal"></button>';
        modalContent.appendChild(header);
        
        const body = document.createElement('div');
        body.className = 'modal-body';
        body.innerHTML = content;
        modalContent.appendChild(body);
        
        const footer = document.createElement('div');
        footer.className = 'modal-footer';
        footer.innerHTML = '<button class="btn btn-secondary" data-bs-dismiss="modal">' + btnCancel + '</button>';
        modalContent.appendChild(footer);
        
        const confirmBtn = document.createElement('button');
        confirmBtn.className = 'btn btn-primary';
        confirmBtn.innerText = btnConfirm;
        footer.appendChild(confirmBtn);
        
        document.body.appendChild(modalEl);
        
        const modal = new bootstrap.Modal(modalEl);
        modal.show();
        
        modalEl.addEventListener('hidden.bs.modal', () => {
            confirmBtn.onclick = null;
            modal.dispose();
            modalEl.remove();
        });
        
        confirmBtn.onclick = () => {
            callback();
            modal.hide();
        };
    }


    loading() {
        const el = document.createElement('div');
        el.className = 'fixed-top w-100 h-100 pe-none d-flex justify-content-center align-items-center';
        el.innerHTML = '<div class="spinner-border fs-5" style="width: 3rem; height: 3rem;" role="status"></div>';
        el.style.zIndex = 9999;
        document.body.appendChild(el);
        return el;
    }
}




class Fetcher {
    constructor(controller) {
        this.ctrl = controller;
        this.requests = 0;
        this.errorNums = 0;
        this.maxErrorNums = 12;
        this.fragErrorRetry = 3;
        this.fragLoadingTimeOut = 25000;
        

        this.latestLiveFrag = {
            main: null,
            audio: null
        };
        this.liveEmptyTry = 0;
        this.liveStartLoadTimer = null;
        this.liveStartLoadTimeout = 5;
        this.liveLoadCustom = false;
        this.liveSavePart = false;
        

        this.singleThread = false;
        this.isDestroy = false;
        this.isEnd = false;
        

        this.tracks = {
            main: [],
            audio: []
        };
        this.fragments = [];
        

        this.listeners = {};
        

        this.decryptdata = [];
        this.errorRetryCancel = false;
    }


    on(event, callback) {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
    }


    emit(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(cb => cb(data));
        }
    }


    loadFragments(fragments, type) {

        const mergeFragments = (arr1, arr2) => {
            if (arr1.length === 0) return arr2;
            if (arr2.length === 0) return arr1;
            
            const result = [];
            const maxLen = Math.max(arr1.length, arr2.length);
            
            for (let i = 0; i < maxLen; i++) {
                if (i < arr1.length) result.push(arr1[i]);
                if (i < arr2.length) result.push(arr2[i]);
            }
            
            return result;
        };
        
        if (this.tracks[type] === undefined) return;
        

        if (this.ctrl.live) {
            const latestFrag = this.latestLiveFrag[type];
            
            if (latestFrag) {
                const newFrags = [];
                for (const frag of fragments) {
                    if (frag.sn > latestFrag.sn) {
                        newFrags.push(frag);
                    }
                }
                fragments = newFrags;
            } else {

                if (fragments.length > 2) {
                    this.liveLoadCustom = true;
                    let totalDuration = 0;
                    for (let i = 0; i < fragments.length - 2; i++) {
                        totalDuration += fragments[i].duration;
                    }
                    this.liveLoadCustom = totalDuration > 3;
                    this.liveStartLoadTimeout = Math.round(totalDuration);
                }
            }
            
            if (fragments.length) {
                this.latestLiveFrag[type] = fragments[fragments.length - 1];
            }
            
            if (fragments.length) {
                this.liveEmptyTry = 0;
            } else {
                this.liveEmptyTry++;
            }
            

            if (this.liveEmptyTry > 6) {
                if (fragments.some(f => !f.loaded)) {

                } else {
                    this.emit('end', {});
                }
            }
            
            this.tracks[type].push(...fragments);
            
            if (this.fragments.length) {
                const { main, audio } = this.tracks;
                this.fragments = mergeFragments(audio, main);
            } else {
                this.fragments.push(...fragments);
            }
        } else {

            if (!this.tracks[type].length) {
                this.tracks[type] = fragments;
                const { main, audio } = this.tracks;
                this.fragments = mergeFragments(audio, main);
            }
        }
    }


    headerRange(fragment) {
        let range = null;
        let { byteRangeStartOffset, byteRangeEndOffset } = fragment;
        
        if (Number.isFinite(byteRangeStartOffset)) {
            if (Number.isFinite(byteRangeEndOffset)) {
                byteRangeEndOffset--;
                if (byteRangeEndOffset < 1) {
                    byteRangeEndOffset = '';
                }
            } else {
                byteRangeEndOffset = '';
            }
            range = 'bytes=' + byteRangeStartOffset + '-' + byteRangeEndOffset;
        }
        
        const headers = new Headers();
        if (range) {
            headers.append('Range', range);
        }
        return headers;
    }


    deleteLiveFrag(fragment) {
        const { type } = fragment;
        const track = this.tracks[type];
        
        let index = track.indexOf(fragment);
        if (index > -1) {
            track.splice(index, 1);
        }
        
        index = this.fragments.indexOf(fragment);
        if (index > -1) {
            this.fragments.splice(index, 1);
        }
    }


    async fLoader() {
        if (this.isDestroy || this.isEnd) return;
        
        const { isPause, isFailure, isCompleted, options, live, isPreviewed } = this.ctrl;
        const { errorNums, maxErrorNums, fragments } = this;
        
        let { threads } = options;
        let isLiveMode = false;
        

        if (live) {
            isLiveMode = true;
            let trackFrags = this.tracks.main.length ? this.tracks.main : this.tracks.audio;
            trackFrags = trackFrags.filter(f => f.loaded !== 1);
            if (trackFrags.length > 1) {
                threads = Math.min(trackFrags.length, 2);
                isLiveMode = false;
            }
        } else if (this.singleThread) {
            threads = 1;
        }
        

        if (isFailure || isPause || isCompleted || this.requests >= threads) {
            return;
        }
        

        if (errorNums >= maxErrorNums) {
            if (live) {
                this.emit('end', {});
            } else {
                this.ctrl.isPause = true;
                this.singleThread = true;
                this.ctrl.ui.setPause(true);
            }
            return;
        }
        
        const shouldWait = threads < 2 || isLiveMode || !isPreviewed;
        let hasLoading = false;
        

        for (const frag of fragments) {
            if (frag.loading) {
                hasLoading = true;
            } else if (!frag.loaded) {
                this.fFetcher(frag);
                if (!shouldWait && !this.isEnd) {
                    this.fLoader();
                }
                return;
            }
        }
        

        if (!hasLoading && !this.isEnd) {
            if (live) {
                if (this.ctrl.isStop) {
                    this.isEnd = true;
                    this.emit('end', {});
                } else if (this.liveSavePart) {
                    this.liveSavePart = false;
                    this.ctrl.savePart();
                }
            } else {
                this.isEnd = true;
                setTimeout(() => {
                    this.emit('end', {});
                }, 1000);
            }
        }
    }


    fFetcher(fragment) {

        if (fragment.encrypted) {
            if (!this.ctrl.encryptedAllow) {
                this.emit('error', {
                    fragment,
                    error: {
                        text: 'Encrypted streams are not supported',
                        fatal: true
                    }
                });
                return;
            }
            
            if (!fragment.decryptdata) {
                this.emit('error', {
                    fragment,
                    error: {
                        text: 'Unrecognized encrypted stream',
                        fatal: true
                    }
                });
                return;
            }
        }
        
        fragment.loading = 1;
        this.requests++;
        
        if (fragment.retry === undefined) {
            fragment.retry = 0;
        }
        
        const method = this.ctrl.method;
        const headers = this.headerRange(fragment);
        
        this.loader(fragment.url, headers, method, 'blob').then(async ({ data, error }) => {
            if (error) {
                const { code } = error;
                

                if (code === 429) {
                    this.singleThread = true;
                }
                
                this.errorNums++;
                fragment.error = error;
                fragment.retry++;
                

                if (fragment.retry >= this.fragErrorRetry || code === 404 || code === 403 || this.ctrl.live) {
                    fragment.loaded = 1;
                    this.emit('error', {
                        fragment,
                        error
                    });
                }
            } else {

                if (fragment.encrypted) {
                    try {
                        data = await this.decrypt(fragment, data);
                    } catch (e) {
                        this.emit('error', {
                            fragment,
                            error: {
                                text: 'Decryption failed: ' + e.message,
                                fatal: false
                            }
                        });
                        fragment.loading = 0;
                        this.requests--;
                        this.fLoader();
                        return;
                    }
                }
                

                fragment.loaded = 1;
                fragment.loading = 0;
                fragment.data = data;
                
                this.emit('data', { fragment, data });
            }
            
            fragment.loading = 0;
            this.requests--;
            this.fLoader();
        });
    }

    async loader(url, headers, method, responseType) {
        try {
            const response = await fetch(url, {
                method: method || 'GET',
                headers: headers
            });
            
            if (!response.ok) {
                return {
                    data: null,
                    error: {
                        code: response.status,
                        text: response.statusText
                    }
                };
            }
            
            let data;
            if (responseType === 'blob') {
                data = await response.blob();
            } else if (responseType === 'arraybuffer') {
                data = await response.arrayBuffer();
            } else {
                data = await response.text();
            }
            
            return { data, error: null };
        } catch (e) {
            return {
                data: null,
                error: {
                    code: 0,
                    text: e.message
                }
            };
        }
    }


    async decrypt(fragment, data) {
        const { decryptdata } = fragment;
        const { uri, iv, method } = decryptdata;
        

        let key = this.decryptdata[uri];
        if (!key) {
            const keyResponse = await this.loader(uri, new Headers(), 'GET', 'arraybuffer');
            if (keyResponse.error) {
                throw new Error('Failed to fetch decryption key');
            }
            key = keyResponse.data;
            this.decryptdata[uri] = key;
        }
        

        let ivBuffer;
        if (iv) {
            ivBuffer = iv.buffer || iv;
        } else {

            ivBuffer = new ArrayBuffer(16);
            new DataView(ivBuffer).setUint32(12, fragment.sn, false);
        }
        

        if (method === 'AES-128') {
            const cryptoKey = await crypto.subtle.importKey(
                'raw',
                key,
                { name: 'AES-CBC' },
                false,
                ['decrypt']
            );
            
            const arrayBuffer = data instanceof Blob ? await data.arrayBuffer() : data;
            const decrypted = await crypto.subtle.decrypt(
                { name: 'AES-CBC', iv: ivBuffer },
                cryptoKey,
                arrayBuffer
            );
            
            return new Blob([decrypted]);
        }
        
        return data;
    }


    async errorRetry() {
        const errorFrags = this.ctrl.errorFrags || [];
        
        for (const frag of errorFrags) {
            if (this.errorRetryCancel) break;
            
            frag.error.onloading?.();
            frag.loaded = 0;
            frag.loading = 0;
            frag.retry = 0;
            delete frag.error;
            
            await new Promise(resolve => {
                const checkLoaded = setInterval(() => {
                    if (frag.loaded || this.errorRetryCancel) {
                        clearInterval(checkLoaded);
                        if (frag.error) {
                            frag.error.onerror?.();
                        } else {
                            frag.error?.onsuccess?.();
                        }
                        resolve();
                    }
                }, 100);
                
                this.fFetcher(frag);
            });
        }
        

        const stillError = errorFrags.filter(f => f.error);
        if (stillError.length === 0) {
            this.ctrl.ui.hide(this.ctrl.ui.$errorFrags);
            this.ctrl.completed();
        }
    }


    destroy() {
        this.isDestroy = true;
        this.listeners = {};
        this.fragments = [];
        this.tracks = { main: [], audio: [] };
    }
}




class Controller {
    constructor(container, panel) {
        this.container = container;
        this.panel = panel;
        this.hasData = true;
        

        this.isPause = false;
        this.isStop = false;
        this.isFailure = false;
        this.isCompleted = false;
        this.isInitialized = false;
        this.isPreviewed = false;
        

        this.result = null;
        this.loadedSize = 0;
        this.fragCount = { total: 0 };
        this.fragLoaded = 0;

        this.live = false;
        this.liveUiInit = false;
        

        this.hls = null;
        this.currentLevelId = -1;
        this.encryptedAllow = true;
        

        this.channel = null;
        this.messageId = 0;
        this.messagePromises = {};
        

        this.ruleId = 0;
        this.ruleDomains = [];
        

        this.speedInterval = null;
        this.speedSize = 0;
        

        this.parts = [];
        this.partIndex = 0;
        

        this.previewURL = null;

        this.loading = null;
        

        this.errorFrags = [];
        

        this.modules = {};
    }


    async load(data) {

        const { Options } = await import(MODULE_PATH.OPTIONS);
        this.options = new Options();
        
        if (data) {

            this.filename = this.options.filenameType === 'title' ? data.title : data.name;
            this.id = data.requestId || null;
            this.tabId = data.tabId;
            this.url = data.url;
            this.storageKey = data.storageKey;
            this.initiator = data.initiator;
            this.contentType = data.contentType;
            this.type = data.type;
            this.title = data.title;
            this.name = data.name || null;
            this.headers = data.headers || {};
            this.method = data.method || 'GET';
            this.live = data.isLive || false;
            

            const { saveAs } = await import(MODULE_PATH.SAVEAS);
            const { default: Hls } = await import(MODULE_PATH.HLS);
            
            this.modules.saveAs = saveAs;
            this.modules.Hls = Hls;
            

            this.nameConvert();
            

            await this.loadPanel();
            

            this.hlsLoader();
        } else {
            this.hasData = false;
            this.loadPanel();
        }
    }


    loadPanel() {
        return new Promise((resolve) => {
            const panelEl = document.getElementById(this.panel);
            this.ui = new Panel(panelEl, this);
            
            this.ui.init().then(() => {
                const container = document.getElementById(this.container);
                while (container.firstElementChild) {
                    container.firstElementChild.remove();
                }
                container.appendChild(panelEl);
                panelEl.classList.remove('d-none');
                resolve();
            });
        });
    }


    hlsLoader() {
        const Hls = this.modules.Hls;
        

        const config = {
            enableWorker: true,
            lowLatencyMode: false,
            backBufferLength: 90,
            maxBufferSize: 0,
            maxBufferLength: 0,
            startLevel: -1,
            autoStartLoad: false,
            xhrSetup: (xhr, url) => {

                if (this.headers) {
                    for (const [key, value] of Object.entries(this.headers)) {
                        if (key.toLowerCase() !== 'host') {
                            xhr.setRequestHeader(key, value);
                        }
                    }
                }
            }
        };
        
        this.hls = new Hls(config);
        

        this.fetcher = new Fetcher(this);
        

        this.bindHlsEvents();
        

        this.hls.loadSource(this.url);
        

        this.updateRules();
    }


    bindHlsEvents() {
        const Hls = this.modules.Hls;
        

        this.hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
            const { levels } = data;
            
            if (!this.isInitialized) {
                this.isInitialized = true;
                

                let levelId = this.currentLevelId;
                if (levelId < 0) {
                    levelId = this.getDefaultLevelId(levels);
                    this.currentLevelId = levelId;
                }
                
                this.hls.currentLevel = levelId;
                this.ui.setResolution(levelId);
            }
        });
        

        this.hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
            const { level } = data;
            this.ui.switchResolution(level);
        });
        

        this.hls.on(Hls.Events.FRAG_LOADING, (event, data) => {

        });
        

        this.hls.on(Hls.Events.FRAG_PARSED, (event, data) => {
            const { frag } = data;
            

            if (frag.type === 'main' || frag.type === 'audio') {
                this.fetcher.loadFragments([frag], frag.type);
            }
        });
        

        this.hls.on(Hls.Events.LEVEL_LOADED, (event, data) => {
            const { details, level } = data;
            

            if (details.live && !this.liveUiInit) {
                this.live = true;
                this.liveUiInit = true;
                this.ui.setLiveStart();
            }
            

            const fragments = details.fragments || [];
            if (fragments.length) {
                this.fetcher.loadFragments(fragments, 'main');
                

                this.fragCount.total = this.fetcher.fragments.length;
                this.ui.setChunks(this.fragCount.total);
                

                const duration = fragments.reduce((sum, f) => sum + f.duration, 0);
                this.ui.setDuration(duration);
            }
            

            if (!this.isPause && !this.isCompleted) {
                this.fetcher.fLoader();
            }
        });
        

        this.hls.on(Hls.Events.AUDIO_TRACK_LOADED, (event, data) => {
            const { details } = data;
            const fragments = details.fragments || [];
            
            if (fragments.length) {
                this.fetcher.loadFragments(fragments, 'audio');
                this.fragCount.total = this.fetcher.fragments.length;
                this.ui.setChunks(this.fragCount.total);
            }
        });
        

        this.hls.on(Hls.Events.ERROR, (event, data) => {
            if (data.fatal) {
                if (this.live && this.loadedSize > 0) {
                    this.completed();
                } else {
                    let errorMsg = data.details + ' / ' + data.error.message;
                    

                    if (data.response?.code === 403 && 
                        data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR && 
                        this.headers?.Cookie) {
                        errorMsg = data.details + ' / <b>Please close this page and try again!</b>';
                    }
                    
                    this.error(errorMsg);
                }
            }
        });
        

        this.fetcher.on('data', ({ fragment, data }) => {
            this.onFragmentData(fragment, data);
        });
        
        this.fetcher.on('error', ({ fragment, error }) => {
            this.onFragmentError(fragment, error);
        });
        
        this.fetcher.on('end', () => {
            this.completed();
        });
    }


    getDefaultLevelId(levels) {
        const defaultRes = this.options.defaultResolution;
        
        if (defaultRes) {
            for (let i = 0; i < levels.length; i++) {
                const level = levels[i];
                const res = level.width + 'x' + level.height;
                if (res === defaultRes) {
                    return i;
                }
            }
        }
        

        return 0;
    }


    switchLevel(levelId) {
        if (this.currentLevelId !== levelId) {
            this.currentLevelId = levelId;
            this.hls.currentLevel = levelId;

            if (!this.live) {
                this.clearData();
                this.hlsLoader();
            }
        }
    }


    onFragmentData(fragment, data) {
        this.fragLoaded++;
        this.loadedSize += data.size || 0;
        this.speedSize += data.size || 0;
        

        this.ui.setProgress();
        this.ui.setLoadedSize(this.loadedSize);
        this.ui.setChunksCompleted(this.fragLoaded);
        

        if (this.live) {
            const duration = this.fetcher.tracks.main.reduce((sum, f) => {
                return sum + (f.loaded ? f.duration : 0);
            }, 0);
            this.ui.setLiveDuration(duration);
            

            if (this.loadedSize > 2147483648) { // 2GB
                this.fetcher.liveSavePart = true;
            }
        }
        

        if (this.options.preview && !this.isPreviewed && this.fragLoaded >= 3) {
            this.enablePreview();
        }
        

        if (!this.speedInterval) {
            this.startSpeedInterval();
        }
    }


    onFragmentError(fragment, error) {
        if (error.fatal) {
            this.error(error.text);
            return;
        }

        if (!this.errorFrags.includes(fragment)) {
            this.errorFrags.push(fragment);
        }
    }


    async completed(skipErrors = false) {
        if (this.isCompleted) return;
        this.isCompleted = true;

        this.stopSpeedInterval();
        

        if (!skipErrors && this.errorFrags.length > 0) {
            this.ui.errorFrags(this.errorFrags);
            this.isCompleted = false;
            return;
        }

        this.loading = this.ui.loading();
        
        try {

            const fragments = this.fetcher.fragments.filter(f => f.loaded && f.data);
            const blobs = fragments.map(f => f.data);
            

            const result = await this.muxToMp4(blobs);
            
            this.result = result;
            this.loadingRemove();
            this.ui.setCompleted();
            

            if (this.options.autoSave) {
                this.save(result).then(() => {
                    this.ui.clearCache();
                });
            }
            

            this.removeRules();
        } catch (e) {
            this.loadingRemove();
            this.error('Muxing failed: ' + e.message);
        }
    }


    async muxToMp4(blobs) {

        const { ISOBoxer } = await import(MODULE_PATH.ISO_BOXER);
        

        const totalSize = blobs.reduce((sum, b) => sum + b.size, 0);
        const combined = new Uint8Array(totalSize);
        
        let offset = 0;
        for (const blob of blobs) {
            const buffer = await blob.arrayBuffer();
            combined.set(new Uint8Array(buffer), offset);
            offset += buffer.byteLength;
        }
        

        return new Blob([combined], { type: 'video/mp4' });
    }


    save(blob) {
        let filename = this.filename;

        if (filename.toLowerCase().endsWith('.m3u8') || 
            filename.toLowerCase().endsWith('.m3u')) {
            const parts = filename.split('.');
            parts.splice(-1, 1);
            filename = parts.join('.');
        }
        
        filename += '.mp4';
        return this.modules.saveAs(blob, filename);
    }


    async saveLoaded() {
        const fragments = this.fetcher.fragments.filter(f => f.loaded && f.data);
        
        if (fragments.length === 0) return;
        
        this.loading = this.ui.loading();
        
        try {
            const blobs = fragments.map(f => f.data);
            const result = await this.muxToMp4(blobs);
            
            this.loadingRemove();
            
            let filename = this.filename;
            if (filename.toLowerCase().endsWith('.m3u8') || 
                filename.toLowerCase().endsWith('.m3u')) {
                const parts = filename.split('.');
                parts.splice(-1, 1);
                filename = parts.join('.');
            }
            filename += '-partial.mp4';
            
            await this.modules.saveAs(result, filename);
            this.ui.showDownloadsList();
        } catch (e) {
            this.loadingRemove();
            this.ui.setError('Save failed: ' + e.message);
        }
    }


    async savePart() {
        this.partIndex++;
        
        const fragments = this.fetcher.fragments.filter(f => f.loaded && f.data);
        if (fragments.length === 0) return;
        
        const blobs = fragments.map(f => f.data);
        const duration = fragments.reduce((sum, f) => sum + f.duration, 0);
        const size = blobs.reduce((sum, b) => sum + b.size, 0);
        

        const updatePart = this.ui.createPart(this.filename, this.partIndex, duration, size);
        
        try {
            const result = await this.muxToMp4(blobs);
            

            fragments.forEach(f => {
                f.data = null;
            });
            

            this.loadedSize = 0;
            
            updatePart(result);
            this.parts.push(result);
        } catch (e) {
            updatePart(null);
        }
    }


    enablePreview() {
        const fragments = this.fetcher.fragments.filter(f => f.loaded && f.data);
        if (fragments.length < 3) return;
        
        const blobs = fragments.slice(0, 3).map(f => f.data);
        const combined = new Blob(blobs, { type: 'video/mp2t' });
        const url = URL.createObjectURL(combined);
        
        this.ui.setPreview(url);
        this.isPreviewed = true;
        this.previewURL = url;
    }


    disablePreview() {
        if (this.previewURL) {
            URL.revokeObjectURL(this.previewURL);
            this.previewURL = null;
        }
        this.isPreviewed = false;
    }


    error(message) {
        this.isFailure = true;
        this.ui.setError(message);
        this.removeRules();
        this.stopSpeedInterval();
    }


    clearData() {
        this.fetcher?.destroy();
        this.fragLoaded = 0;
        this.loadedSize = 0;
        this.speedSize = 0;
        this.errorFrags = [];
        this.isCompleted = false;
        this.isPreviewed = false;
        this.disablePreview();
    }


    loadingRemove() {
        if (this.loading) {
            this.loading.remove();
            this.loading = null;
        }
    }


    startSpeedInterval() {
        if (this.speedInterval) return;
        
        this.speedInterval = setInterval(() => {
            if (this.isPause || this.isCompleted || this.isFailure) {
                this.ui.setSpeed(0);
                return;
            }
            
            const speed = Math.round(this.speedSize / 3);
            this.ui.setSpeed(speed);
            this.speedSize = 0;
        }, 3000);
    }


    stopSpeedInterval() {
        if (this.speedInterval) {
            clearInterval(this.speedInterval);
            this.speedInterval = null;
        }
        this.ui.setSpeed(0);
    }


    nameConvert() {
        const convert = (str) => {
            if (!str) return '';
            str = str.replace(/['"*`~#$%^&()=+:;,!\\\/|{}?<>\r\n\t]/g, ' ');
            str = str.replace(/\s+/g, ' ');
            str = str.trim();
            if (str.length > 255) {
                str = str.substring(0, 255) + '...';
            }
            return str;
        };
        
        this.title = convert(this.title);
        this.name = convert(this.name);
        this.filename = convert(this.filename);
    }

    sendMessage(cmd, data, waitResponse = true) {
        return new Promise((resolve) => {
            if (!this.channel) {
                this.channel = new BroadcastChannel('channel-' + this.tabId);
                this.channel.addEventListener('message', (event) => {
                    const msg = event.data;
                    if (msg.id !== undefined) {
                        const callback = this.messagePromises[msg.id];
                        if (typeof callback === 'function') {
                            callback(msg.data);
                            delete this.messagePromises[msg.id];
                        }
                    }
                });
            }
            
            let msgId = this.messageId++;
            while (this.messagePromises[msgId]) {
                msgId = this.messageId++;
            }
            
            if (waitResponse) {
                this.messagePromises[msgId] = resolve;
            } else {
                resolve(null);
            }
            
            this.channel.postMessage({
                id: msgId,
                cmd: cmd,
                data: data,
                response: waitResponse
            });
        });
    }


    getTopLevelDomain(url) {
        try {
            const hostname = new URL(url).hostname;
            const parts = hostname.split('.');
            if (parts.length >= 2) {
                return parts.slice(-2).join('.');
            }
            return hostname;
        } catch (e) {
            return null;
        }
    }


    isRequestDomainsSupport() {
        return typeof chrome !== 'undefined' && 
               chrome.declarativeNetRequest && 
               chrome.declarativeNetRequest.RuleCondition;
    }


    createRuleAction(headers) {
        const requestHeaders = [];
        
        for (const [key, value] of Object.entries(headers)) {
            if (key.toLowerCase() !== 'host') {
                requestHeaders.push({
                    header: key,
                    operation: 'set',
                    value: value
                });
            }
        }
        
        return {
            type: 'modifyHeaders',
            requestHeaders: requestHeaders
        };
    }


    updateRules() {
        return new Promise((resolve) => {
            if (this.ruleDomains.length < 1) {
                resolve();
                return;
            }
            
            const headers = this.headers || {};
            const condition = {
                domainType: 'thirdParty',
                tabIds: [this.tabId]
            };
            
            if (this.isRequestDomainsSupport()) {
                condition.requestDomains = this.ruleDomains;
            } else {
                const patterns = this.ruleDomains.map(d => 
                    '(?:.*\\.)?' + d.replace(/\./g, '\\.')
                );
                condition.regexFilter = 'https?://(?:www\\.)?('+patterns.join('|')+')(?:\\d+)?(?:/[^s]*)?';
            }
            
            const rule = {
                priority: 1,
                action: this.createRuleAction(headers),
                condition: condition
            };
            
            this.sendMessage('SET_RULES', {
                ruleObject: rule,
                ruleId: this.ruleId
            }, true).then((ruleId) => {
                this.ruleId = ruleId;
                resolve();
            });
        });
    }


    removeRules() {
        if (this.ruleId) {
            this.sendMessage('REMOVE_RULES', { ruleId: this.ruleId }, false);
            this.ruleId = 0;
        }
    }
}



export { Panel, Fetcher, Controller };
