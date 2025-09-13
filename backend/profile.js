const express = require('express');
const axios = require('axios');
const xml2js = require('xml2js');
const router = express.Router();

const auth = {
  username: 'K901533',
  password: 'Sabarna@kaar@0611@'
};

const SOAP_URL = 'http://172.17.19.24:8000/sap/bc/srt/scs/sap/zsrv_profile?sap-client=100';

router.post('/profile', async (req, res) => {
  const { customerId } = req.body;

  if (!customerId) {
    return res.status(400).json({ error: 'customerId is required' });
  }

  const soapRequest = `
    <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                      xmlns:urn="urn:sap-com:document:sap:rfc:functions">
      <soapenv:Header/>
      <soapenv:Body>
        <urn:ZFM_CUSTOM_PROFILE>
          <WF_CUSTOMER_ID>${customerId}</WF_CUSTOMER_ID>
        </urn:ZFM_CUSTOM_PROFILE>
      </soapenv:Body>
    </soapenv:Envelope>`;

  try {
    const response = await axios.post(SOAP_URL, soapRequest, {
      headers: {
        'Content-Type': 'text/xml;charset=UTF-8',
        'SOAPAction': 'urn:sap-com:document:sap:rfc:functions'
      },
      auth
    });

    const result = await xml2js.parseStringPromise(response.data, { explicitArray: false });

    const body = result['soap-env:Envelope']?.['soap-env:Body'];
    const responseData = body?.['n0:ZFM_CUSTOM_PROFILEResponse'];

    if (!responseData) {
      return res.status(500).json({ message: 'No profile data found in response.' });
    }
    const profile = {
      customerId: customerId,                        
      address: responseData?.EV_ADDRESS || '',
      name: responseData?.EV_NAME || '',
      street: responseData?.EV_STREET || '',
      city: responseData?.EV_CITY || '',
      country: responseData?.EV_CTRY || '',
      postal: responseData?.EV_POSTAL || ''
    };

    return res.json({ profile, message: 'Profile fetched successfully ' });

  } catch (error) {
    console.error('SAP Profile Fetch Error:', error?.response?.data || error.message);
    res.status(500).json({ error: 'Failed to fetch profile data from SAP.' });
  }
});

module.exports = router;
