const nodemon = require('nodemon');

// Chỉ khởi động lại tiến trình. Không gửi lại yêu cầu tạo đề đang dang dở.
let pendingRestart;
let lastRecovery = 0;

nodemon({ script: 'index.js' })
  .on('start', () => {
    clearTimeout(pendingRestart);
    console.log('[dev] Khởi động backend. Nhập rs để khởi động lại.');
  })
  .on('crash', () => {
    if (Date.now() - lastRecovery < 60_000) {
      console.error('[dev] Backend lại dừng. Chờ sửa mã nguồn hoặc nhập rs.');
      return;
    }
    console.error('[dev] Backend dừng bất ngờ. Sẽ thử khởi động lại sau 2 giây.');
    pendingRestart = setTimeout(() => {
      lastRecovery = Date.now();
      nodemon.restart();
    }, 2000);
  })
  .on('quit', () => {
    clearTimeout(pendingRestart);
    process.exit(0);
  });
