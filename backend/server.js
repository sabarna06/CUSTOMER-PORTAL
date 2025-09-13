const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const bodyParser = require('body-parser');

const login = require('./login');
const profile = require('./profile');
const inquiry = require('./inquiry');
const salesdata = require('./salesdata');
const delivery = require('./delivery');
const aging = require('./aging'); 
const cdmemo = require('./cdmemo');
const overall = require('./overall');
const invoice = require('./invoice');
 

dotenv.config();

const app = express();

app.use(cors());
app.use(bodyParser.json());
app.use(express.json());

app.use('/api/customer', login);
app.use('/api/customer', profile);
app.use('/api/customer', inquiry);
app.use('/api/customer', salesdata);
app.use('/api/customer', delivery);
app.use('/api/customer', aging); 
app.use('/api/customer', cdmemo);
app.use('/api/customer', overall);
app.use('/api/customer', invoice);



const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
