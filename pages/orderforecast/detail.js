var app = getApp();

function formatDateTime(value) {
  if (!value) {
    return "";
  }
  return String(value).replace("T", " ").replace(/\.\d+$/, "").substring(0, 19);
}

function formatAmount(value) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }
  return Number(value).toFixed(2);
}

function formatSize(value) {
  var size = Number(value || 0);
  if (size < 1024) {
    return size + " B";
  }
  if (size < 1024 * 1024) {
    return (size / 1024).toFixed(1) + " KB";
  }
  return (size / 1024 / 1024).toFixed(1) + " MB";
}

Page({
  data: {
    id: null,
    item: null,
    attributes: [],
    loading: true
  },

  onLoad: function (options) {
    this.setData({ id: options.id });
    this.loadDetail();
  },

  loadDetail: function () {
    var that = this;
    wx.showLoading({ title: "请稍后", mask: true });
    app.NetRequest({
      url: app.globalData.serverAddress + "/ReceiveGoodsManifest/GetDetail",
      method: "GET",
      data: { id: this.data.id },
      success: function (res) {
        var item = res || {};
        item.CreateAtDisplay = formatDateTime(item.CreateAt);
        item.DeclaredValueDisplay = formatAmount(item.DeclaredValue);
        item.WeightDisplay = item.Weight === null || item.Weight === undefined ? "-" : item.Weight + " KG";
        if (item.Documents) {
          for (var i = 0; i < item.Documents.length; i++) {
            item.Documents[i].CreateAtDisplay = formatDateTime(item.Documents[i].CreateAt);
            item.Documents[i].SizeDisplay = formatSize(item.Documents[i].Size);
          }
        }

        var attributes = [];
        if (item.RequiresDutiesAndTaxesPrepayment) {
          attributes.push("关税预付");
        }
        if (item.RequiresSeparateCustomsDeclaration) {
          attributes.push("单独报关");
        }
        if (item.RequiresSpecialVatInvoice) {
          attributes.push("开专用发票");
        }
        if (item.BatteryModel) {
          attributes.push(item.BatteryModel);
        }

        that.setData({
          item: item,
          attributes: attributes
        });
      },
      fail: function () {
        wx.showToast({ title: "详情加载失败", icon: "none" });
      },
      complete: function () {
        wx.hideLoading();
        that.setData({ loading: false });
      }
    });
  },

  previewDocument: function (e) {
    var id = e.currentTarget.dataset.id;
    var fileName = e.currentTarget.dataset.name || "随货资料";
    this.downloadAndOpen(
      app.globalData.serverAddress + "/ReceiveGoodsManifest/PreviewDocument?id=" + id,
      fileName
    );
  },

  downloadDocument: function (e) {
    var id = e.currentTarget.dataset.id;
    var fileName = e.currentTarget.dataset.name || "随货资料";
    this.downloadAndOpen(
      app.globalData.serverAddress + "/ReceiveGoodsManifest/DownloadDocument?id=" + id,
      fileName
    );
  },

  downloadLabel: function () {
    if (!this.data.item) {
      return;
    }
    this.downloadAndOpen(
      app.globalData.serverAddress + "/ReceiveGoodsManifest/GetLabel?id=" + this.data.item.ObjectId,
      (this.data.item.ObjectNo || "入仓标签") + ".pdf"
    );
  },

  downloadAndOpen: function (url, fileName) {
    var that = this;
    wx.showLoading({ title: "正在获取", mask: true });
    wx.downloadFile({
      url: url,
      header: app.globalData.header,
      success: function (res) {
        if (res.statusCode !== 200) {
          wx.showToast({ title: "文件获取失败", icon: "none" });
          return;
        }
        var extension = that.getExtension(fileName);
        var openOptions = {
          filePath: res.tempFilePath,
          showMenu: true,
          fail: function () {
            if (that.isImage(extension)) {
              wx.previewImage({
                current: res.tempFilePath,
                urls: [res.tempFilePath]
              });
            } else {
              wx.showToast({ title: "暂不支持预览该文件", icon: "none" });
            }
          }
        };
        if (["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx"].indexOf(extension) >= 0) {
          openOptions.fileType = extension;
        }
        wx.openDocument(openOptions);
      },
      fail: function () {
        wx.showToast({ title: "文件获取失败", icon: "none" });
      },
      complete: function () {
        wx.hideLoading();
      }
    });
  },

  getExtension: function (fileName) {
    var index = String(fileName || "").lastIndexOf(".");
    return index >= 0 ? String(fileName).substring(index + 1).toLowerCase() : "";
  },

  isImage: function (extension) {
    return ["jpg", "jpeg", "png", "gif", "bmp", "webp"].indexOf(extension) >= 0;
  },

  copyValue: function (e) {
    var value = e.currentTarget.dataset.value;
    if (!value) {
      return;
    }
    wx.setClipboardData({ data: String(value) });
  },

  retry: function () {
    this.setData({ loading: true });
    this.loadDetail();
  }
});
