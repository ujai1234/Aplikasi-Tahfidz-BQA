const http = require('http');

const { TEST_LOGIN_USERNAME, TEST_LOGIN_PASSWORD } = process.env;
if (!TEST_LOGIN_USERNAME || !TEST_LOGIN_PASSWORD) {
  throw new Error("TEST_LOGIN_USERNAME dan TEST_LOGIN_PASSWORD wajib diisi");
}

const data = JSON.stringify({
  usernameOrEmail: TEST_LOGIN_USERNAME,
  password: TEST_LOGIN_PASSWORD
});

const options = {
  hostname: 'localhost',
  port: 4000,
  path: '/api/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': data.length
  }
};

const req = http.request(options, res => {
  console.log(`statusCode: ${res.statusCode}`);
  if (res.statusCode !== 200) process.exitCode = 1;
  res.resume();
});

req.on('error', error => {
  console.error(error);
});

req.write(data);
req.end();
