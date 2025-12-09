import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSelector } from 'react-redux';
import { get } from 'api/api';
import html2canvas from 'html2canvas';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceDot
} from 'recharts';

import heightForAgeData from './data/height-for-age.json';
import weightForAgeData from './data/weight-for-age.json';
import bmiForAgeData from './data/bmi-for-age.json';
import weightForHeightData from './data/weight-for-height.json';
import headCircumferenceData from './data/head-circumference-for-age.json';

const percentileLines = [
  { key: 'p3', label: '3rd', color: '#16c172' },
  { key: 'p10', label: '10th', color: '#ff5f5f' },
  { key: 'p25', label: '25th', color: '#4f8df7' },
  { key: 'p50', label: '50th', color: '#c355ff' },
  { key: 'p75', label: '75th', color: '#ff8e4c' },
  { key: 'p90', label: '90th', color: '#ffba49' },
  { key: 'p97', label: '97th', color: '#8c9eff' }
];

const parseNumber = (value) => {
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const computeAgeFromDOB = (dob) => {
  if (!dob) return null;
  const dobDate = new Date(dob);
  if (Number.isNaN(dobDate.getTime())) return null;
  const today = new Date();
  const diff = today - dobDate;
  if (diff < 0) return null;
  return Math.floor(diff / (1000 * 60 * 60 * 24 * 30.4375));
};

const chartDefinitions = {
  heightForAge: {
    label: 'WHO Height-for-Age percentile',
    description: "Height reference (0-5 years)",
    dataset: heightForAgeData,
    xKey: 'ageMonths',
    yLabel: 'Height (cm)',
    xLabel: 'Age (months)',
    unit: 'cm',
    getPoint: ({ ageInMonths, formData }) => {
      const heightVal = parseNumber(formData.height);
      if (ageInMonths === null || heightVal === null) return null;
      return { x: ageInMonths, y: heightVal };
    }
  },
  weightForAge: {
    label: 'WHO Weight-for-Age percentile',
    description: "Weight reference (0-5 years)",
    dataset: weightForAgeData,
    xKey: 'ageMonths',
    yLabel: 'Weight (kg)',
    xLabel: 'Age (months)',
    unit: 'kg',
    getPoint: ({ ageInMonths, formData }) => {
      const weightVal = parseNumber(formData.weight);
      if (ageInMonths === null || weightVal === null) return null;
      return { x: ageInMonths, y: weightVal };
    }
  },
  bmiForAge: {
    label: 'WHO BMI-for-Age percentile',
    description: "BMI reference (0-5 years)",
    dataset: bmiForAgeData,
    xKey: 'ageMonths',
    yLabel: 'BMI',
    xLabel: 'Age (months)',
    unit: '',
    getPoint: ({ ageInMonths, bmiValue }) => {
      if (ageInMonths === null || !Number.isFinite(bmiValue)) return null;
      return { x: ageInMonths, y: bmiValue };
    }
  },
  weightForHeight: {
    label: 'WHO Weight-for-Height percentile',
    description: "Weight vs Height (Length) reference",
    dataset: weightForHeightData,
    xKey: 'lengthOrHeight',
    yLabel: 'Weight (kg)',
    xLabel: 'Length / Height (cm)',
    unit: 'kg',
    getPoint: ({ formData }) => {
      const heightVal = parseNumber(formData.height);
      const weightVal = parseNumber(formData.weight);
      if (heightVal === null || weightVal === null) return null;
      return { x: heightVal, y: weightVal };
    }
  },
  headCircumference: {
    label: 'WHO Head Circumference-for-Age percentile',
    description: 'Head circumference reference (0-5 years)',
    dataset: headCircumferenceData,
    xKey: 'ageMonths',
    yLabel: 'Head circumference (cm)',
    xLabel: 'Age (months)',
    unit: 'cm',
    getPoint: ({ ageInMonths, formData }) => {
      const headVal = parseNumber(formData.headCircumference);
      if (ageInMonths === null || headVal === null) return null;
      return { x: ageInMonths, y: headVal };
    }
  }
};

const Divider = ({ label }) => (
  <div style={styles.dividerContainer}>
    <div style={styles.line} />
    <span style={styles.dividerLabel}>{label}</span>
    <div style={styles.line} />
  </div>
);

const RoundedInput = ({ name, placeholder, value, onChange, isFullWidth, type = 'number', step = 'any', disabled = false }) => (
  <input
    type={type}
    name={name}
    placeholder={placeholder}
    value={value}
    onChange={onChange}
    step={step}
    disabled={disabled}
    style={{ ...styles.roundedInput, width: isFullWidth ? '100%' : '48%', cursor: disabled ? 'not-allowed' : 'text', backgroundColor: disabled ? '#f5f5f5' : '#f5faff' }}
  />
);

const ChartButton = ({ label, onClick, isActive }) => (
  <button type="button" onClick={onClick} style={{ ...styles.chartButton, ...(isActive ? styles.chartButtonActive : {}) }}>
    {label}
  </button>
);

const GrowthChart = ({ patientVitalData: propVitalData }) => {
  const patientState = useSelector((state) => state.patient || {});
  const patient = useSelector((state) => state.patient.selectedPatient);
  const { selectedPatient } = patientState;

  const [fetchedVitals, setFetchedVitals] = useState(null);
  const activeVitalData = propVitalData || patientState.patientVitalData || fetchedVitals;
  const [gender, setGender] = useState('boy');
  const [bmi, setBmi] = useState('');
  const [selectedChart, setSelectedChart] = useState('heightForAge');
  const chartCardRef = useRef(null);

  const [formData, setFormData] = useState({
    years: '',
    months: '',
    dob: '',
    weight: '',
    height: '',
    headCircumference: '',
    motherHeight: '',
    fatherHeight: ''
  });

  useEffect(() => {
    const fetchVitals = async () => {
      if (propVitalData || patientState.patientVitalData) return;
      if (patient?.patientId?._id) {
        try {
          const response = await get(`form-setup/vital-master/get/${patient?.patientId?._id}`);
          if (response?.data) {
            setFetchedVitals(response.data);
          }
        } catch (error) {
          console.error('Error fetching vitals', error);
        }
      }
    };
    fetchVitals();
  }, [patient?.patientId?._id, propVitalData, patientState.patientVitalData]);

  const calculateBMI = (weight, height) => {
    const w = parseFloat(weight);
    const h = parseFloat(height) / 100;
    if (!Number.isFinite(w) || !Number.isFinite(h) || h === 0) return '';
    return (w / (h * h)).toFixed(2);
  };

  const calculateAgeFromDOB = (dobDate) => {
    const today = new Date();
    let years = today.getFullYear() - dobDate.getFullYear();
    let months = today.getMonth() - dobDate.getMonth();
    if (months < 0 || (months === 0 && today.getDate() < dobDate.getDate())) {
      years -= 1;
      months += 12;
    }
    if (today.getDate() < dobDate.getDate()) {
      months -= 1;
      if (months < 0) months = 11;
    }
    return { years: years.toString(), months: months.toString() };
  };

  useEffect(() => {
    let newFormData = { ...formData };
    let hasUpdates = false;

    if (selectedPatient) {
      const incomingGender = selectedPatient.gender || '';
      if (incomingGender.toLowerCase().includes('female')) {
        setGender('girl');
      } else if (incomingGender.toLowerCase().includes('male')) {
        setGender('boy');
      }

      if (selectedPatient.dob) {
        const dateObj = new Date(selectedPatient.dob);
        if (!Number.isNaN(dateObj.getTime())) {
          const formattedDOB = dateObj.toISOString().split('T')[0];
          if (newFormData.dob !== formattedDOB) {
            newFormData.dob = formattedDOB;
            const calculatedAge = calculateAgeFromDOB(dateObj);
            newFormData.years = calculatedAge.years;
            newFormData.months = calculatedAge.months;
            hasUpdates = true;
          }
        }
      }

      if (selectedPatient.motherHeight && selectedPatient.motherHeight !== newFormData.motherHeight) {
        newFormData.motherHeight = selectedPatient.motherHeight;
        hasUpdates = true;
      }
      if (selectedPatient.fatherHeight && selectedPatient.fatherHeight !== newFormData.fatherHeight) {
        newFormData.fatherHeight = selectedPatient.fatherHeight;
        hasUpdates = true;
      }
    }

    if (activeVitalData) {
      const getLatest = (arr) => (Array.isArray(arr) && arr.length > 0 ? arr[arr.length - 1] : null);
      const heightArr = activeVitalData.height || activeVitalData.Height;
      const weightArr = activeVitalData.weight || activeVitalData.Weight;
      const headArr = activeVitalData['head circumference'] || activeVitalData.headCircumference || activeVitalData['Head Circumference'];

      const heightEntry = getLatest(heightArr);
      const weightEntry = getLatest(weightArr);
      const headEntry = getLatest(headArr);

      const latestHeight = heightEntry ? (heightEntry.height || heightEntry.value || heightEntry) : '';
      const latestWeight = weightEntry ? (weightEntry.weight || weightEntry.value || weightEntry) : '';
      const latestHead = headEntry ? (headEntry.headCircumference || headEntry.value || headEntry) : '';

      if (latestHeight && latestHeight.toString() !== newFormData.height) {
        newFormData.height = latestHeight;
        hasUpdates = true;
      }
      if (latestWeight && latestWeight.toString() !== newFormData.weight) {
        newFormData.weight = latestWeight;
        hasUpdates = true;
      }
      if (latestHead && latestHead.toString() !== newFormData.headCircumference) {
        newFormData.headCircumference = latestHead;
        hasUpdates = true;
      }

      const calculatedBmi = calculateBMI(latestWeight || formData.weight, latestHeight || formData.height);
      if (calculatedBmi && calculatedBmi !== bmi) {
        setBmi(calculatedBmi);
      }
    }

    if (hasUpdates) {
      setFormData((prev) => ({ ...prev, ...newFormData }));
    }
  }, [selectedPatient, activeVitalData]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      if (name === 'weight' || name === 'height') {
        const currentHeight = name === 'height' ? value : prev.height;
        const currentWeight = name === 'weight' ? value : prev.weight;
        setBmi(calculateBMI(currentWeight, currentHeight));
      }
      if (name === 'dob' && value) {
        const dobAge = computeAgeFromDOB(value);
        if (dobAge !== null) {
          const years = Math.floor(dobAge / 12).toString();
          const months = (dobAge % 12).toString();
          return { ...updated, years, months };
        }
      }
      return updated;
    });
  };

  const ageInMonths = useMemo(() => {
    const yearVal = parseFloat(formData.years);
    const monthVal = parseFloat(formData.months);
    if (Number.isFinite(yearVal) || Number.isFinite(monthVal)) {
      const years = Number.isFinite(yearVal) ? yearVal : 0;
      const months = Number.isFinite(monthVal) ? monthVal : 0;
      return Math.max(0, years * 12 + months);
    }
    const dobMonths = computeAgeFromDOB(formData.dob);
    return dobMonths ?? null;
  }, [formData.years, formData.months, formData.dob]);

  const bmiValue = parseFloat(bmi);
  const activeDefinition = chartDefinitions[selectedChart];
  const dataset = activeDefinition?.dataset?.[gender] || [];
  const childPoint = activeDefinition?.getPoint({
    ageInMonths,
    formData,
    bmiValue
  });

  const isPointWithinRange = useMemo(() => {
    if (!childPoint || !dataset.length || !activeDefinition) return true;
    const axisKey = activeDefinition.xKey;
    const xValues = dataset.map((row) => row[axisKey]);
    const min = Math.min(...xValues);
    const max = Math.max(...xValues);
    return childPoint.x >= min && childPoint.x <= max;
  }, [childPoint, dataset, activeDefinition]);

  const captureChart = async () => {
    if (!chartCardRef.current) return null;
    return html2canvas(chartCardRef.current, {
      backgroundColor: '#ffffff',
      scale: window.devicePixelRatio || 2
    });
  };

  const handleDownloadChart = async () => {
    const canvas = await captureChart();
    if (!canvas) return;
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `${patient?.patientFirstName || 'child'}-${selectedChart}.png`;
    link.click();
  };

  const handlePrintChart = async () => {
    const canvas = await captureChart();
    if (!canvas) return;
    const imgData = canvas.toDataURL('image/png');
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`<html><head><title>Growth Chart</title></head><body style="margin:0"><img src="${imgData}" style="width:100%"/></body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const patientName = `${patient?.patientFirstName || ''} ${patient?.patientLastName || ''}`.trim() || 'Child';

  return (
    <div style={styles.pageBackground}>
      <div style={styles.mainCard}>
        {/* <div style={styles.headerContent}>
          <div>
            <p style={styles.childName}>{patientName}</p>
            <p style={styles.helperText}>Please update the child&apos;s latest vitals to view accurate growth percentiles.</p>
          </div>
          <div style={styles.badgeGroup}>
            <div style={styles.badge}>
              <span>Calculated Age</span>
              <strong>{Number.isFinite(ageInMonths) ? `${Math.floor(ageInMonths / 12)}y ${Math.round(ageInMonths % 12)}m` : '—'}</strong>
            </div>
            <div style={styles.badge}>
              <span>Current BMI</span>
              <strong>{Number.isFinite(bmiValue) ? bmiValue : '—'}</strong>
            </div>
          </div>
        </div> */}

        <div style={styles.content}>
          <div style={styles.genderSection}>
            <div style={styles.genderContainer}>
              <button
                type="button"
                style={{ ...styles.genderBtn, ...(gender === 'oy' ? styles.boyActive : styles.inactiveBtn) }}
                onClick={() => setGender('boy')}
              >
                Boy
              </button>
              <button
                type="button"
                style={{ ...styles.genderBtn, ...(gender === 'irl' ? styles.girlActive : styles.inactiveBtn) }}
                onClick={() => setGender('girl')}
              >
                Girl
              </button>
            </div>
          </div>

          <div style={styles.formGrid}>
            <div style={styles.column}>
              <Divider label="Age" />
              <div style={styles.row}>
                <RoundedInput name="years" placeholder="Years" value={formData.ears} onChange={handleInputChange} />
                <RoundedInput name="months" placeholder="Months" value={formData.onths} onChange={handleInputChange} />
              </div>
              <div style={styles.orText}>— OR —</div>
              <Divider label="Date of Birth" />
              <div style={styles.fullWidthInputContainer}>
                <RoundedInput
                  name="dob"
                  type="date"
                  placeholder="Select DOB"
                  value={formData.ob}
                  onChange={handleInputChange}
                  isFullWidth
                  step="1"
                />
              </div>
            </div>

            <div style={styles.column}>
              <Divider label="Measurements" />
              <div style={styles.rowLabelGroup}>
                <label style={styles.inputLabel}>Weight (kg)</label>
                <label style={styles.inputLabel}>Height (cm)</label>
              </div>
              <div style={styles.row}>
                <RoundedInput name="weight" value={formData.eight} onChange={handleInputChange} />
                <RoundedInput name="height" value={formData.eight} onChange={handleInputChange} />
              </div>
              <label style={styles.centerLabel}>Head Circumference (cm)</label>
              <RoundedInput
                name="headCircumference"
                value={formData.headCircumference}
                onChange={handleInputChange}
                isFullWidth
              />
              <Divider label="Parents' Height (cm)" />
              <div style={styles.rowLabelGroup}>
                <label style={styles.inputLabel}>Mother</label>
                <label style={styles.inputLabel}>Father</label>
              </div>
              <div style={styles.row}>
                <RoundedInput name="motherHeight" value={formData.motherHeight} onChange={handleInputChange} />
                <RoundedInput name="fatherHeight" value={formData.fatherHeight} onChange={handleInputChange} />
              </div>
            </div>
          </div>
        </div>

        {/* <section style={styles.chartSection}>
          <div style={styles.chartHeader}>
            <div>
              <p style={styles.chartTitle}>{activeDefinition?.label}</p>
              <p style={styles.chartSubtitle}>
                {gender === 'boy' ? "Boy's" : "Girl's"} {activeDefinition?.description}
              </p>
              {!isPointWithinRange && (
                <p style={styles.warningText}>Child&apos;s value is outside the WHO reference range for this chart.</p>
              )}
            </div>
            <div style={styles.chartActions}>
              <button type="button" style={styles.secondaryBtn} onClick={handleDownloadChart}>
                Download
              </button>
              <button type="button" style={styles.primaryBtn} onClick={handlePrintChart}>
                Print
              </button>
            </div>
          </div>
          <div style={styles.chartBody} ref={chartCardRef}>
            {dataset.length ? (
              <ResponsiveContainer width="100%" height={420}>
                <LineChart data={dataset} margin={{ top: 20, right: 20, left: 10, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis
                    dataKey={activeDefinition?.xKey}
                    label={{ value: activeDefinition?.xLabel, position: 'insideBottom', offset: -15 }}
                    stroke="#607d8b"
                  />
                  <YAxis
                    label={{
                      value: activeDefinition?.yLabel,
                      angle: -90,
                      position: 'insideLeft',
                      offset: 10
                    }}
                    stroke="#607d8b"
                    domain={['auto', 'auto']}
                  />
                  <Tooltip />
                  <Legend />
                  {percentileLines.map(({ key, label, color }) => (
                    <Line key={key} type="monotone" dataKey={key} stroke={color} strokeWidth={2} dot={false} name={label} />
                  ))}
                  {childPoint && (
                    <ReferenceDot
                      x={childPoint.x}
                      y={childPoint.y}
                      r={6}
                      label={{ value: "Child's value", position: 'top', fill: '#0d47a1', fontSize: 12 }}
                      fill="#0d47a1"
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p style={styles.emptyChartText}>Reference data is not available.</p>
            )}
          </div>
        </section> */}

        <div style={styles.footerSection}>
          {/* <div style={styles.greenBanner}>Growth and Development Charts</div> */}
          {/* <div style={styles.chartGrid}>
            <ChartButton
              label="WHO Height-for-Age percentile"
              onClick={() => setSelectedChart('heightForAge')}
              isActive={selectedChart === 'heightForAge'}
            />
            <ChartButton
              label="WHO Weight-for-Age percentile"
              onClick={() => setSelectedChart('weightForAge')}
              isActive={selectedChart === 'weightForAge'}
            />
            <ChartButton
              label="WHO BMI-for-Age percentile"
              onClick={() => setSelectedChart('bmi ForAge')}
              isActive={selectedChart === 'bmiForAge'}
            />
            <ChartButton
              label="WHO Weight-for-Height percentile"
              onClick={() => setSelectedChart('weightForHeight')}
              isActive={selectedChart === 'weightForHeight'}
            />
            <ChartButton
              label="WHO Head Circumference-for-Age"
              onClick={() => setSelectedChart('headCircumference')}
              isActive={selectedChart === 'headCircumference'}
            />
          </div> */}
        </div>
      </div>
    </div>
  );
};

const styles = {
  pageBackground: {
    backgroundColor: '#eef2f6',
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
    padding: '30px 16px',
    fontFamily: '"Segoe UI", Roboto, Helvetica, Arial, sans-serif'
  },
  mainCard: {
    width: '100%',
    maxWidth: '1200px',
    backgroundColor: '#fff',
    borderRadius: '16px',
    boxShadow: '0 12px 32px rgba(15,23,42,0.08)',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    gap: '0'
  },
  headerContent: {
    backgroundColor: '#f7fbff',
    padding: '24px 32px',
    borderBottom: '1px solid #e0ebf5',
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '16px'
  },
  childName: { fontSize: '1.2rem', fontWeight: 600, color: '#0d47a1', margin: 0 },
  helperText: { marginTop: '4px', color: '#607d8b', fontSize: '0.95rem' },
  badgeGroup: { display: 'flex', gap: '12px', flexWrap: 'wrap' },
  badge: {
    backgroundColor: '#fff',
    borderRadius: '12px',
    padding: '12px 20px',
    border: '1px solid #e0ebf5',
    minWidth: '140px'
  },
  content: { padding: '24px 32px' },
  genderSection: { display: 'flex', justifyContent: 'center', marginBottom: '24px' },
  genderContainer: { display: 'flex', gap: '12px' },
  genderBtn: {
    padding: '12px 32px',
    borderRadius: '999px',
    border: 'none',
    fontSize: '15px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all .2s ease'
  },
  boyActive: { backgroundColor: '#00b0ff', color: '#fff', boxShadow: '0 8px 20px rgba(0,176,255,.35)' },
  girlActive: { backgroundColor: '#ff7eb6', color: '#fff', boxShadow: '0 8px 20px rgba(255,126,182,.35)' },
  inactiveBtn: { backgroundColor: '#e0e7ff', color: '#5c6bc0' },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '32px'
  },
  column: { display: 'flex', flexDirection: 'column', gap: '16px' },
  dividerContainer: { display: 'flex', alignItems: 'center', margin: '8px 0' },
  line: { flex: 1, height: '1px', backgroundColor: '#e0ebf5' },
  dividerLabel: { padding: '0 12px', color: '#1565c0', fontSize: '0.9rem', fontWeight: 600 },
  row: { display: 'flex', justifyContent: 'space-between', gap: '12px' },
  roundedInput: {
    padding: '14px 18px',
    borderRadius: '999px',
    border: '1px solid #cdd5f7',
    fontSize: '15px',
    textAlign: 'center',
    transition: 'border-color .2s ease'
  },
  orText: { textAlign: 'center', color: '#90a4ae', fontWeight: 600, letterSpacing: '1px' },
  fullWidthInputContainer: { width: '100%' },
  rowLabelGroup: { display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#607d8b' },
  inputLabel: { flex: 1, textAlign: 'center' },
  centerLabel: { textAlign: 'center', fontSize: '0.85rem', color: '#607d8b' },
  chartSection: { borderTop: '1px solid #e0ebf5', padding: '24px 32px', backgroundColor: '#fbfdff' },
  chartHeader: { display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', marginBottom: '16px' },
  chartTitle: { fontSize: '1.1rem', fontWeight: 600, margin: 0, color: '#0d47a1' },
  chartSubtitle: { margin: '4px 0', color: '#607d8b' },
  warningText: { margin: 0, color: '#e65100', fontWeight: 600 },
  chartActions: { display: 'flex', gap: '12px' },
  primaryBtn: {
    backgroundColor: '#0d47a1',
    color: '#fff',
    border: 'none',
    borderRadius: '999px',
    padding: '10px 20px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  secondaryBtn: {
    backgroundColor: '#e3f2fd',
    color: '#0d47a1',
    border: 'none',
    borderRadius: '999px',
    padding: '10px 20px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  chartBody: {
    backgroundColor: '#fff',
    borderRadius: '16px',
    border: '1px solid #e0ebf5',
    padding: '16px',
    minHeight: '420px'
  },
  emptyChartText: { textAlign: 'center', padding: '80px 0', color: '#90a4ae' },
  footerSection: { backgroundColor: '#f1f8e9' },
  greenBanner: { backgroundColor: '#2e7d32', color: '#fff', textAlign: 'center', padding: '14px', fontWeight: 600 },
  chartGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '16px',
    padding: '24px 32px'
  },
  chartButton: {
    padding: '14px 18px',
    borderRadius: '999px',
    border: '1px solid #ffc3a0',
    backgroundColor: '#ffe2d2',
    fontWeight: 600,
    cursor: 'pointer',
    color: '#5d4037',
    transition: 'all .2s ease'
  },
  chartButtonActive: { backgroundColor: '#ff8e4c', color: '#fff', borderColor: '#ff8e4c', boxShadow: '0 8px 18px rgba(255,142,76,.35)' }
};

export default GrowthChart;