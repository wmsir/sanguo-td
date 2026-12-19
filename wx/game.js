'use strict';

// 《烽火三国：阵防奇谋》微信小游戏入口
// 加载构建产物 bundle.js，并将微信原生触控事件挂载到统一触控分发器
var bundle = require('./bundle.js');

if (bundle && typeof bundle.startWxMiniGame === 'function') {
  bundle.startWxMiniGame({ externalTouchBridge: true });
}

if (typeof wx !== 'undefined' && bundle && typeof bundle.dispatchWxTouch === 'function') {
  wx.onTouchStart(function (ev) {
    bundle.dispatchWxTouch('start', ev);
  });
  wx.onTouchMove(function (ev) {
    bundle.dispatchWxTouch('move', ev);
  });
  wx.onTouchEnd(function (ev) {
    bundle.dispatchWxTouch('end', ev);
  });
  if (typeof wx.onTouchCancel === 'function') {
    wx.onTouchCancel(function (ev) {
      bundle.dispatchWxTouch('cancel', ev);
    });
  }
}
