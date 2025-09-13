const express = require('express');
const axios = require('axios');
const xml2js = require('xml2js');
const https = require('https');
const router = express.Router();

const sapUser = 'K901533';
const sapPass = 'Sabarna@kaar@0611@';

const sapUrl = 'http://172.17.19.24:8000/sap/bc/srt/scs/sap/zsrv_login?sap-client=100';

router.post('/login', async (req, res) => {
  const { customerId, password } = req.body;

  if (!customerId || !password) {
    return res.status(400).json({ flag: 'E', message: 'Missing customer ID or password' });
  }

  const soapRequest = `
    <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                      xmlns:urn="urn:sap-com:document:sap:rfc:functions">
       <soapenv:Header/>
       <soapenv:Body>
          <urn:ZFM_CUSTOMLOGIN>
             <WF_CUSTOMER_ID>${customerId}</WF_CUSTOMER_ID>
             <WF_PASSWORD>${password}</WF_PASSWORD>
          </urn:ZFM_CUSTOMLOGIN>
       </soapenv:Body>
    </soapenv:Envelope>
  `;

  try {
    const response = await axios.post(sapUrl, soapRequest, {
      headers: {
        'Content-Type': 'text/xml',
        'Authorization': 'Basic ' + Buffer.from(`${sapUser}:${sapPass}`).toString('base64'),
        'SOAPAction': 'urn:sap-com:document:sap:rfc:functions'
      },
      httpsAgent: new https.Agent({ rejectUnauthorized: false })
    });
    console.log(' Raw SAP XML:\n', response.data);

    xml2js.parseString(response.data, { explicitArray: false }, (err, result) => {
      if (err) {
        console.error(' XML Parse Error:', err);
        return res.status(500).json({ flag: 'E', message: 'Invalid XML from SAP' });
      }

      try {
        const soapBody = result['soap-env:Envelope']['soap-env:Body'];
        const loginResponse =
          soapBody?.['n0:ZFM_CUSTOMLOGINResponse'] ||
          soapBody?.['ZFM_CUSTOMLOGINResponse'];

        const message = loginResponse?.['WF_MESSAGE'] || 'Unknown SAP response';
        const isSuccess = message.toLowerCase().includes('success');

        return res.status(200).json({
          flag: isSuccess ? 'S' : 'E',
          message
        });

      } catch (parseErr) {
        console.error(' Response Structure Error:', parseErr);
        return res.status(500).json({ flag: 'E', message: 'Malformed SAP response' });
      }
    });

  } catch (error) {
    console.error(' SAP Request Error:', error.message);
    return res.status(500).json({ flag: 'E', message: 'SAP connection failed' });
  }
});

module.exports = router;
