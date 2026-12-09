const { contextBridge } = require('electron')
contextBridge.exposeInMainWorld('agencyDesktop', { isDesktop: true })
