const express = require('express');
const axios = require('axios');
const xml2js = require('xml2js');
const router = express.Router();

const auth = {
  username: 'K901533',
  password: 'Sabarna@kaar@0611@'
};

const SOAP_URL = 'http://172.17.19.24:8000/sap/bc/srt/scs/sap/zsrv_cdmemo?sap-client=100';

router.post('/cdmemo', async (req, res) => {
  const { customerId } = req.body;

  if (!customerId) {
    return res.status(400).json({ error: 'customerId is required' });
  }

  const paddedCustomerId = customerId.trim().padStart(10, '0');

  const soapRequest = `
    <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                      xmlns:urn="urn:sap-com:document:sap:rfc:functions">
      <soapenv:Header/>
      <soapenv:Body>
        <urn:ZFM_CUSTOMER_CDMEMO>
          <WF_CUSTOMER_ID>${paddedCustomerId}</WF_CUSTOMER_ID>
        </urn:ZFM_CUSTOMER_CDMEMO>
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

    const responseKey = Object.keys(body).find(k => k.includes('ZFM_CUSTOMER_CDMEMO'));
    if (!responseKey) throw new Error('No valid response found in SOAP result');

    const responseData = body[responseKey][0];
    const items = responseData.ET_CDMEMO_TT?.[0]?.item || [];

    const normalized = items.map(item => ({
      vbeln: item.VBELN?.[0] || '',
      fkart: item.FKART?.[0] || '',
      xblnr: item.XBLNR?.[0] || '',
      kunag: item.KUNAG?.[0] || '',
      fkdat: item.FKDAT?.[0] || '',
      erdat: item.ERDAT?.[0] || '',
      ernam: item.ERNAM?.[0] || '',
      waerk: item.WAERK?.[0] || '',
      netwr: item.NETWR?.[0] || '',
      name1: item.NAME1?.[0] || ''
    }));

    return res.json({
      success: true,
      data: normalized
    });

  } catch (error) {
    console.error('SAP CDMemo Error:', error?.response?.data || error.message);
    res.status(500).json({ error: 'Failed to fetch CDMemo data from SAP.' });
  }
});

module.exports = router;
