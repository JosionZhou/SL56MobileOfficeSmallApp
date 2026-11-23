var app = getApp();

function pad(value) {
  return value < 10 ? "0" + value : String(value);
}

function formatDate(date) {
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}

function getDefaultEndDate() {
  var end = new Date();
  end.setDate(end.getDate() + 1);
  return formatDate(end);
}

function formatDateTime(value) {
  if (!value) {
    return "";
  }
  return String(value).replace("T", " ").replace(/\.\d+$/, "").substring(0, 19);
}

Page({
  data: {
    keyword: "",
    result: [],
    pageIndex: 1,
    pageSize: 15,
    totalRecords: 0,
    hasMore: true,
    loading: false,
    firstLoading: true,
    noData: false,
    filtersOpen: false,
    activeFilters: [],
    startDate: "",
    endDate: "",
    customerId: null,
    customerName: "",
    customerKeyword: "",
    customerOptions: [],
    employeeId: null,
    employeeName: "",
    employeeKeyword: "",
    employeeOptions: [],
    entryTypeIndex: 0,
    entryTypeOptions: [
      { name: "全部类型", value: null },
      { name: "快速预报", value: 0 },
      { name: "运单预报", value: 1 }
    ]
  },

  onLoad: function () {
    var start = new Date();
    start.setDate(start.getDate() - 30);
    this.setData({
      startDate: formatDate(start),
      endDate: getDefaultEndDate()
    });
    wx.showLoading({ title: "请稍后", mask: true });
    this.fetchData(false, false);
  },

  onUnload: function () {
    clearTimeout(this.searchTimer);
    clearTimeout(this.customerTimer);
    clearTimeout(this.employeeTimer);
  },

  onPullDownRefresh: function () {
    this.setData({ pageIndex: 1 });
    this.fetchData(false, true);
  },

  onReachBottom: function () {
    if (!this.data.hasMore || this.data.loading) {
      return;
    }
    this.setData({ pageIndex: this.data.pageIndex + 1 });
    this.fetchData(true, false);
  },

  fetchData: function (append, stopRefresh) {
    if (this.data.loading && append) {
      return;
    }

    var that = this;
    var serial = (this.requestSerial || 0) + 1;
    this.requestSerial = serial;
    var entryType = this.data.entryTypeOptions[this.data.entryTypeIndex].value;
    var requestData = {
      pageIndex: append ? this.data.pageIndex : 1,
      pageSize: this.data.pageSize,
      startDate: this.data.startDate,
      endDate: this.data.endDate
    };

    if (this.data.keyword.trim()) {
      requestData.keyword = this.data.keyword.trim();
    }
    if (this.data.customerId) {
      requestData.customerId = this.data.customerId;
    }
    if (this.data.employeeId) {
      requestData.salesmanIdOrMerchandiserId = this.data.employeeId;
    }
    if (entryType !== null) {
      requestData.entryType = entryType;
    }
    var appliedFilters = this.buildActiveFilters(requestData);

    this.setData({
      loading: true,
      firstLoading: !append && this.data.result.length === 0
    });

    app.NetRequest({
      url: app.globalData.serverAddress + "/ReceiveGoodsManifest/GetList",
      method: "GET",
      data: requestData,
      success: function (res) {
        if (serial !== that.requestSerial) {
          return;
        }
        var incoming = (res && res.Rows) || [];
        for (var i = 0; i < incoming.length; i++) {
          incoming[i].CreateAtDisplay = formatDateTime(incoming[i].CreateAt);
        }
        var rows = append ? that.data.result.concat(incoming) : incoming;
        that.setData({
          pageIndex: append ? that.data.pageIndex : 1,
          result: rows,
          totalRecords: (res && res.TotalRecords) || 0,
          hasMore: !!(res && res.HasMore),
          noData: rows.length === 0,
          activeFilters: appliedFilters
        });
      },
      fail: function () {
        wx.showToast({ title: "查询失败", icon: "none" });
      },
      complete: function () {
        if (serial !== that.requestSerial) {
          return;
        }
        wx.hideLoading();
        wx.stopPullDownRefresh();
        that.setData({
          loading: false,
          firstLoading: false
        });
      }
    });
  },

  buildActiveFilters: function (requestData) {
    var filters = [];
    if (requestData.keyword) {
      filters.push({ key: "keyword", text: "搜索：" + requestData.keyword });
    }
    if (requestData.startDate || requestData.endDate) {
      filters.push({
        key: "date",
        text: "日期：" + (requestData.startDate || "不限") + " 至 " + (requestData.endDate || "不限")
      });
    }
    if (requestData.entryType !== undefined) {
      filters.push({
        key: "entryType",
        text: this.data.entryTypeOptions[this.data.entryTypeIndex].name
      });
    }
    if (requestData.customerId) {
      filters.push({
        key: "customer",
        text: "客户：" + (this.data.customerName || this.data.customerKeyword)
      });
    }
    if (requestData.salesmanIdOrMerchandiserId) {
      filters.push({
        key: "employee",
        text: "业务/跟单：" + (this.data.employeeName || this.data.employeeKeyword)
      });
    }
    return filters;
  },

  onKeywordInput: function (e) {
    var that = this;
    this.setData({ keyword: e.detail.value });
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(function () {
      that.searchNow();
    }, 450);
  },

  clearKeyword: function () {
    clearTimeout(this.searchTimer);
    this.setData({ keyword: "" });
    this.searchNow();
  },

  searchNow: function () {
    if (this.data.result.length === 0) {
      wx.showLoading({ title: "查询中", mask: true });
    }
    this.setData({
      pageIndex: 1,
      hasMore: true,
      noData: false
    });
    this.fetchData(false, false);
  },

  toggleFilters: function () {
    this.setData({ filtersOpen: !this.data.filtersOpen });
  },

  onStartDateChange: function (e) {
    this.setData({ startDate: e.detail.value });
  },

  onEndDateChange: function (e) {
    this.setData({ endDate: e.detail.value });
  },

  onEntryTypeChange: function (e) {
    this.setData({ entryTypeIndex: Number(e.detail.value) });
  },

  onCustomerKeywordInput: function (e) {
    var that = this;
    var keyword = e.detail.value;
    this.setData({
      customerKeyword: keyword,
      customerId: null,
      customerName: "",
      customerOptions: []
    });
    clearTimeout(this.customerTimer);
    if (!keyword.trim()) {
      return;
    }
    this.customerTimer = setTimeout(function () {
      that.searchCustomers(keyword.trim());
    }, 350);
  },

  searchCustomers: function (key) {
    var that = this;
    app.NetRequest({
      url: app.globalData.serverAddress + "/ReceiveGoodsManifest/SearchCustomers",
      method: "GET",
      data: { key: key },
      success: function (res) {
        if (key !== that.data.customerKeyword.trim()) {
          return;
        }
        that.setData({ customerOptions: res || [] });
      }
    });
  },

  selectCustomer: function (e) {
    var index = Number(e.currentTarget.dataset.index);
    var option = this.data.customerOptions[index];
    if (!option) {
      return;
    }
    this.setData({
      customerId: option.Id,
      customerName: option.Name,
      customerKeyword: option.ObjectNo + " - " + option.Name,
      customerOptions: []
    });
  },

  clearCustomer: function () {
    this.setData({
      customerId: null,
      customerName: "",
      customerKeyword: "",
      customerOptions: []
    });
  },

  onEmployeeKeywordInput: function (e) {
    var that = this;
    var keyword = e.detail.value;
    this.setData({
      employeeKeyword: keyword,
      employeeId: null,
      employeeName: "",
      employeeOptions: []
    });
    clearTimeout(this.employeeTimer);
    if (!keyword.trim()) {
      return;
    }
    this.employeeTimer = setTimeout(function () {
      that.searchEmployees(keyword.trim());
    }, 350);
  },

  searchEmployees: function (key) {
    var that = this;
    app.NetRequest({
      url: app.globalData.serverAddress + "/ReceiveGoodsManifest/SearchEmployees",
      method: "GET",
      data: { key: key },
      success: function (res) {
        if (key !== that.data.employeeKeyword.trim()) {
          return;
        }
        that.setData({ employeeOptions: res || [] });
      }
    });
  },

  selectEmployee: function (e) {
    var index = Number(e.currentTarget.dataset.index);
    var option = this.data.employeeOptions[index];
    if (!option) {
      return;
    }
    this.setData({
      employeeId: option.Id,
      employeeName: option.Name,
      employeeKeyword: option.ObjectNo + " - " + option.Name,
      employeeOptions: []
    });
  },

  clearEmployee: function () {
    this.setData({
      employeeId: null,
      employeeName: "",
      employeeKeyword: "",
      employeeOptions: []
    });
  },

  applyFilters: function () {
    this.setData({ filtersOpen: false, pageIndex: 1 });
    this.searchNow();
  },

  resetFilters: function () {
    var start = new Date();
    start.setDate(start.getDate() - 30);
    this.setData({
      startDate: formatDate(start),
      endDate: getDefaultEndDate(),
      customerId: null,
      customerName: "",
      customerKeyword: "",
      customerOptions: [],
      employeeId: null,
      employeeName: "",
      employeeKeyword: "",
      employeeOptions: [],
      entryTypeIndex: 0,
      filtersOpen: false,
      pageIndex: 1
    });
    this.searchNow();
  },

  openDetail: function (e) {
    wx.navigateTo({
      url: "/pages/orderforecast/detail?id=" + e.currentTarget.dataset.id
    });
  }
});
