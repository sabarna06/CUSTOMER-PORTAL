const express = require('express');
const axios = require('axios');
const xml2js = require('xml2js');
const router = express.Router();

const auth = {
  username: 'K901533',
  password: 'Sabarna@kaar@0611@'
};

const SOAP_URL = 'http://172.17.19.24:8000/sap/bc/srt/scs/sap/zsrv_list_of_delivery?sap-client=100';

router.post('/delivery', async (req, res) => {
  console.log("Incoming body:", req.body);

  let { customerId } = req.body;
  if (!customerId) {
    return res.status(400).json({ error: 'Customer ID is required' });
  }

  customerId = customerId.trim();

  if (!/^\d+$/.test(customerId)) {
    return res.status(400).json({ error: 'Customer ID must be numeric (SAP KUNNR)' });
  }

  const paddedCustomerId = customerId.padStart(10, '0');
  console.log("Using Customer ID:", paddedCustomerId);

  const soapRequest = `
    <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                      xmlns:urn="urn:sap-com:document:sap:rfc:functions">
      <soapenv:Header/>
      <soapenv:Body>
        <urn:ZFM_CUSTOM_DELIVERY>
          <WF_CUSTOMER_ID>${paddedCustomerId}</WF_CUSTOMER_ID>
        </urn:ZFM_CUSTOM_DELIVERY>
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

    const parsed = await xml2js.parseStringPromise(response.data);

    const envelopeKey = Object.keys(parsed).find(k => k.includes('Envelope'));
    const bodyKey = Object.keys(parsed[envelopeKey]).find(k => k.includes('Body'));
    const body = parsed[envelopeKey][bodyKey][0];

    const responseKey = Object.keys(body).find(k => k.includes('ZFM_CUSTOM_DELIVERY'));
    if (!responseKey) throw new Error('No valid response found in SOAP result');

    const responseData = body[responseKey][0];
    console.log("Response keys:", Object.keys(responseData));

    const table = responseData.ET_DELIVERY_TT?.[0] || responseData.ET_DELIVERY?.[0] || null;
    const items = table?.item || [];

    const normalized = (Array.isArray(items) ? items : [items]).map(item => ({
      vbeln: item.VBELN?.[0] || '',
      erdat: item.ERDAT?.[0] || '',
      posnr: item.POSNR?.[0] || '',
      matnr: item.MATNR?.[0] || '',
      arktx: item.ARKTX?.[0] || '',
      vstel: item.VSTEL?.[0] || '',
      vkorg: item.VKORG?.[0] || '',
      lffart: item.LFART?.[0] || '',
      lfdat: item.LFDAT?.[0] || '',
      lfimg: item.LFIMG?.[0] || '',
      vrkme: item.VRKME?.[0] || ''
    }));

    return res.json({ success: true, data: normalized });

  } catch (error) {
    console.error('SAP Delivery Error:', error?.response?.data || error.message);
    res.status(500).json({ error: 'Failed to fetch delivery data from SAP.' });
  }
});

module.exports = router;
