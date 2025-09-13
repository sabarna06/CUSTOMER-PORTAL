const express = require('express');
const router = express.Router();
const axios = require('axios');
const { XMLParser } = require('fast-xml-parser');

const SAP_URL = 'http://172.17.19.24:8000/sap/bc/srt/scs/sap/zsrv_salesdata?sap-client=100';

const SAP_USERNAME = 'K901533';
const SAP_PASSWORD = 'Sabarna@kaar@0611@';

router.post('/salesdata', async (req, res) => {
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
          <urn:ZFM_CUSTOM_SALESORDER>
             <WF_CUSTOMER_ID>${paddedCustomerId}</WF_CUSTOMER_ID>
          </urn:ZFM_CUSTOM_SALESORDER>
       </soapenv:Body>
    </soapenv:Envelope>
  `;

  try {
    const response = await axios.post(SAP_URL, soapRequest, {
      headers: {
        'Content-Type': 'text/xml;charset=UTF-8',
        'SOAPAction': 'urn:sap-com:document:sap:rfc:functions:ZFM_CUSTOM_SALESORDER',
      },
      auth: { username: SAP_USERNAME, password: SAP_PASSWORD },
    });

    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' });
    const parsed = parser.parse(response.data);

    const envelopeKey = Object.keys(parsed).find(k => k.includes('Envelope'));
    const bodyKey = Object.keys(parsed[envelopeKey]).find(k => k.includes('Body'));
    const body = parsed[envelopeKey][bodyKey];

    const responseKey = Object.keys(body).find(k => k.includes('ZFM_CUSTOM_SALESORDERResponse'));
    if (!responseKey) throw new Error('No valid response found in SOAP result');

    const responseData = body[responseKey];
    console.log("Response keys:", Object.keys(responseData));

    const table = responseData.ET_SALESDATA_TT || responseData.ET_SALESDATA || null;
    let items = [];
    if (table) items = table.item ? table.item : [];

    const normalized = (Array.isArray(items) ? items : [items]).map(item => ({
      vbeln: item.VBELN || '',
      erdat: item.ERDAT || '',
      matnr: item.MATNR || '',
      arktx: item.ARKTX || '',
      kwmeng: item.KWMENG || '',
      vrkme: item.VRKME || '',
      netwr: item.NETWR || '',
      waerk: item.WAERK || '',
      posnr: item.POSNR || '',
      auart: item.AUART || ''
    }));

    return res.json({ success: true, data: normalized });

  } catch (err) {
    console.error('Error fetching sales data:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to fetch sales data from SAP' });
  }
});

module.exports = router;
