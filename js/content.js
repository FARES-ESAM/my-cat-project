const { version } = chrome.runtime.getManifest();
document.body.setAttribute('data-version', version);

let channel = null;


chrome.storage.local.get(['queue'], async ({ queue }) => {
    const { currentTabId, tabsCount } = await new Promise((resolve) => {
        chrome.runtime.sendMessage({
            cmd: 'GET_TAB_ID',
            parameter: {}
        }, (response) => {
            resolve(response);
        });
    });
    

    channel = new BroadcastChannel(`channel-${currentTabId}`);
    

    channel.addEventListener('message', (event) => {
        const { id, cmd, data, response } = event.data;
        
        
        if (cmd === 'GET_ALL_STORAGE') {

            const { storageKey } = data;
            
            chrome.storage.local.get([storageKey], (storage) => {
                if (Object.keys(storage).length !== 0) {
                    storage = storage[storageKey];
                }
                
                if (response) {
                    channel.postMessage({
                        id: id,
                        data: storage
                    });
                }
            });
        }
        
      
        else if (cmd === 'BG_FETCH') {
            chrome.runtime.sendMessage({
                cmd: cmd,
                parameter: data
            }, (result) => {
                // Firefox: service worker sends blob directly (no blobURL)
                // Chrome: offscreen sends blobURL that needs to be fetched
                if (result && result.ok) {
                    // Check if we received a blob directly (Firefox) or a blobURL (Chrome)
                    if (result.content) {
                        // Firefox: blob received directly
                        channel.postMessage({
                            id: id,
                            data: {
                                ok: true,
                                content: result.content
                            }
                        });
                    } else if (result.blobURL) {
                        // Chrome: need to fetch the blobURL
                        fetch(result.blobURL)
                            .then((response) => {
                                if (response.ok) {
                                    return response.blob();
                                }
                                throw new Error(`Fetch Error-${response.status}`);
                            })
                            .then((blob) => {
                                channel.postMessage({
                                    id: id,
                                    data: {
                                        ok: true,
                                        content: blob
                                    }
                                });
                            })
                            .catch((error) => {
                                channel.postMessage({
                                    id: id,
                                    data: {
                                        ok: false,
                                        statusText: error.message || error.name
                                    }
                                });
                            })
                            .finally(() => {
                                URL.revokeObjectURL(result.blobURL);
                            });
                    } else {
                        channel.postMessage({
                            id: id,
                            data: { ok: false, statusText: 'Invalid response format' }
                        });
                    }
                } else {
                    channel.postMessage({
                        id: id,
                        data: result || { ok: false, statusText: 'No response from service worker' }
                    });
                }
            });
        }
        
       
        else {
            chrome.runtime.sendMessage({
                cmd: cmd,
                parameter: data
            }, (result) => {
                if (response) {
                    channel.postMessage({
                        id: id,
                        data: result
                    });
                }
            });
        }
    });
    
    window.addEventListener('beforeunload', (event) => {
        if (channel) {
            channel.close();
        }
    });
    
   
    if (queue) {

        queue.tabId = currentTabId;
        queue.tabsCount = tabsCount;
        queue.version = Number(version);
        chrome.storage.local.remove(['queue']);
    }
    

    new BroadcastChannel('catvid-temporary-channel')
        .postMessage(queue ? JSON.stringify(queue) : queue);
    

    
    if (queue) {

        
        if (queue.type !== 'rec') {
            chrome.storage.local.get(['tasks'], ({ tasks }) => {
                if (!tasks) {
                    tasks = [];
                }
                

                tasks.push({
                    tabId: queue.tabId,
                    url: queue.url
                });
                

                chrome.storage.local.set({ tasks: tasks });
            });
        }
        

        
        else {

            let recordingStarted = false;
            

            chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
                const { cmd, parameter } = message;
                

                
                if (cmd === 'REC_ON_DATA') {

                    const { data } = parameter;
                    
                    if (data.url) {

                        fetch(data.url)
                            .then(response => response.blob())
                            .then(blob => {

                                URL.revokeObjectURL(data.url);
                                

                                data.content = blob;
                                

                                if (channel) {
                                    channel.postMessage({
                                        id: cmd,
                                        data: data
                                    });
                                }
                            })
                            .catch(() => {
                                if (data.onended !== undefined) {
                                    data.onended = true;
                                    if (channel) {
                                        channel.postMessage({
                                            id: cmd,
                                            data: data
                                        });
                                    }
                                }
                            });
                    } else {
                        if (channel) {
                            channel.postMessage({
                                id: cmd,
                                data: data
                            });
                        }
                    }
                    

                    if (!recordingStarted) {
                        recordingStarted = true;
                    }
                    
                    sendResponse();
                    return true; 
                }
                

                
                if (cmd === 'REC_STOP') {

                    recordingStarted = false;
                    
                    if (channel) {
                        channel.postMessage({ id: cmd });
                    }
                    
                    sendResponse();
                    return true;
                }
                

                
                if (cmd === 'REC_ERROR') {
                    if (channel) {
                        channel.postMessage({
                            id: cmd,
                            data: parameter
                        });
                    }
                    
                    sendResponse();
                    return true;
                }
                

            });
        }
    }
});

