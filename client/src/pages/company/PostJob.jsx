import VerificationBanner from '@/components/company/VerificationBanner';
import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import axios from 'axios';
import PageSOPBanner from '@/components/common/PageSOPBanner';
import { Link } from 'react-router-dom';
import { JOB_CATEGORIES } from '@/data/jobCategories';
import { EDUCATION_LEVELS, PAY_UNITS, PART_TIME_SCHEDULES } from '@/data/jobFacets';
import { 
  Form, Input, Button, Card, Select, InputNumber, 
  Switch, Space, Typography, Tag, Tooltip, Row, Col, Alert, Spin, Checkbox
} from 'antd';
import { 
  SaveOutlined, SendOutlined, ArrowLeftOutlined,
  PlusOutlined, InfoCircleOutlined, TagsOutlined, TeamOutlined, CloseOutlined
} from '@ant-design/icons';
import { toast } from 'sonner';
import { IndianRupee, Briefcase } from 'lucide-react';
import JobQualityPanel from '@/components/company/JobQualityPanel';
import { trackEvent } from '@/utils/analytics';

const { Title, Text } = Typography;
const { TextArea } = Input;

const API_JOBS_URL = `${import.meta.env.VITE_API_BASE_URL}/jobs`;

const PostJob = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const editId = searchParams.get('edit');
    const hasCompany = Boolean(user?.company);
    const [form] = Form.useForm();
    const watchedJobType = Form.useWatch('jobType', form);
    const watchedPayUnit = Form.useWatch('payUnit', form) || 'year';
    
    const [loading, setLoading] = useState(false);
    // Why a job was refused for its wording. Stays on the page (a toast fades) until the title or description is edited.
    const [blockReason, setBlockReason] = useState('');
    const [draftLoading, setDraftLoading] = useState(false);
    const [fetching, setFetching] = useState(true);
    const [quota, setQuota] = useState(null);
    const [editingJobId, setEditingJobId] = useState(null);
    const [isRangeHidden, setIsRangeHidden] = useState(false);
    const [skills, setSkills] = useState([]);
    const [inputValue, setInputValue] = useState('');

    useEffect(() => {
        const initialize = async () => {
            try {
                setFetching(true);
                // Fetch Quota
                const token = localStorage.getItem('token');
                try {
                    const quotaRes = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/jobs/quota`, {
                        headers: { Authorization: `Bearer ${token}` },
                        timeout: 8000 // a slow or stuck server must not keep the form on the spinner
                    });
                    setQuota(quotaRes.data);
                } catch {
                    // Quota error is non-critical
                }

                // If editing, fetch jobs to find the job to edit
                if (editId) {
                    const res = await axios.get(`${API_JOBS_URL}/company-jobs`);
                    const jobToEdit = res.data.find(j => j._id === editId);
                    if (jobToEdit) {
                        setEditingJobId(jobToEdit._id);
                        setSkills(jobToEdit.skillsRequired || []);
                        setIsRangeHidden(jobToEdit.salary?.isRangeHidden || false);
                        
                        form.setFieldsValue({
                            title: jobToEdit.title,
                            description: jobToEdit.description,
                            vacancies: jobToEdit.vacancies,
                            postedAs: jobToEdit.postedAs || 'company',
                            category: jobToEdit.category || undefined,
                            jobType: jobToEdit.jobType || 'Full-time',
                            internship: jobToEdit.internship ? { ...jobToEdit.internship } : undefined,
                            walkInEnabled: jobToEdit.walkIn?.enabled === true,
                            walkInDate: jobToEdit.walkIn?.date ? String(jobToEdit.walkIn.date).slice(0, 10) : undefined,
                            walkInVenue: jobToEdit.walkIn?.venue || undefined,
                            workMode: jobToEdit.workMode || 'On-site',
                            location: jobToEdit.location,
                            minExperience: jobToEdit.experience?.min || 0,
                            maxExperience: jobToEdit.experience?.max || 0,
                            payUnit: jobToEdit.salary?.unit || 'year',
                            minSalary: jobToEdit.salary?.min ? (jobToEdit.salary?.unit && jobToEdit.salary.unit !== 'year' ? jobToEdit.salary.min : jobToEdit.salary.min / 100000) : null,
                            maxSalary: jobToEdit.salary?.max ? (jobToEdit.salary?.unit && jobToEdit.salary.unit !== 'year' ? jobToEdit.salary.max : jobToEdit.salary.max / 100000) : null,
                            education: jobToEdit.education || undefined,
                            freshersWelcome: !!jobToEdit.freshersWelcome,
                            contractMonths: jobToEdit.contractMonths || undefined,
                            partTime: jobToEdit.partTime ? { ...jobToEdit.partTime, schedule: jobToEdit.partTime.schedule || undefined, hoursPerDay: jobToEdit.partTime.hoursPerDay || undefined } : undefined,
                            isRangeHidden: jobToEdit.salary?.isRangeHidden,
                            additionalDetails: jobToEdit.additionalDetails || [],
                            applicationQuestions: jobToEdit.applicationQuestions || []
                        });
                    }
                } else {
                    // Initial form defaults
                    form.setFieldsValue({
                        postedAs: hasCompany ? 'company' : 'recruiter',
                        jobType: 'Full-time',
                        workMode: 'On-site',
                        payUnit: 'year',
                        vacancies: 1,
                        isRangeHidden: false,
                        applicationQuestions: [
                            { questionText: 'Full Name', type: 'text', isRequired: true, isStandard: true },
                            { questionText: 'Email Address', type: 'text', isRequired: true, isStandard: true },
                            { questionText: 'Phone Number', type: 'text', isRequired: true, isStandard: true },
                            { questionText: 'Resume/CV', type: 'text', isRequired: true, isStandard: true },
                        ]
                    });
                }
            } catch (err) {
                console.error(err);
                toast.error("Failed to load data");
            } finally {
                setFetching(false);
            }
        };
        initialize();
    }, [editId, hasCompany, form]);

    const handleCloseSkill = (removedSkill) => {
        const newSkills = skills.filter((skill) => skill !== removedSkill);
        setSkills(newSkills);
    };

    const handleInputConfirm = () => {
        if (inputValue && skills.indexOf(inputValue) === -1) {
            setSkills([...skills, inputValue]);
        }
        setInputValue('');
    };

    const handleSubmit = async (values, status = 'active') => {
        const loadingSetter = status === 'draft' ? setDraftLoading : setLoading;
        loadingSetter(true);
        try {
            const submissionData = {
                title: values.title,
                description: values.description,
                vacancies: values.vacancies,
                experience: { min: values.minExperience || 0, max: values.maxExperience || 0 },
                category: values.category || '',
                jobType: values.jobType,
                ...(values.jobType === 'Internship' && values.internship ? { internship: {
                    durationMonths: Number(values.internship.durationMonths),
                    stipendType: values.internship.stipendType,
                    stipendAmount: values.internship.stipendType === 'paid' ? Number(values.internship.stipendAmount) : 0,
                    mode: values.internship.mode,
                    certificate: !!values.internship.certificate,
                    ppo: !!values.internship.ppo
                } } : {}),
                workMode: values.workMode,
                location: values.location,
                education: values.education || '',
                walkIn: values.walkInEnabled ? { enabled: true, date: values.walkInDate, venue: values.walkInVenue } : { enabled: false },
                freshersWelcome: !!values.freshersWelcome,
                ...(values.jobType === 'Contract' ? { contractMonths: values.contractMonths || null } : {}),
                ...(values.jobType === 'Part-time' ? { partTime: { hoursPerDay: values.partTime?.hoursPerDay || null, schedule: values.partTime?.schedule || '' } } : {}),
                salary: {
                    // LPA is typed for yearly pay; monthly, daily and hourly pay are typed in rupees.
                    min: values.minSalary ? Number(values.minSalary) * (values.payUnit && values.payUnit !== 'year' ? 1 : 100000) : 0,
                    max: values.maxSalary ? Number(values.maxSalary) * (values.payUnit && values.payUnit !== 'year' ? 1 : 100000) : 0,
                    unit: values.payUnit || 'year',
                    currency: 'INR',
                    isRangeHidden: isRangeHidden
                },
                skillsRequired: skills,
                additionalDetails: values.additionalDetails || [],
                applicationQuestions: values.applicationQuestions || [],
                postedAs: user?.company ? values.postedAs : 'recruiter',
                status
            };

            if (editingJobId) {
                await axios.put(`${API_JOBS_URL}/${editingJobId}`, submissionData);
                toast.success(status === 'draft' ? "Draft updated!" : "Position published successfully!");
            } else {
                await axios.post(API_JOBS_URL, submissionData);
                toast.success(status === 'draft' ? "Job saved as draft!" : "Job posted successfully!");
                // Ad event: a new job was published (not drafts, not edits).
                if (status !== 'draft') trackEvent('job_posted', { job_type: submissionData.jobType || '' });
            }
            navigate('/company/jobs');
        } catch (err) {
            console.error(err);
            if (err.response?.data?.code === 'content_blocked') setBlockReason(err.response.data.msg || 'This job has vulgar, abusive or adult wording. Please remove it and post again.');
            toast.error(err.response?.data?.msg || "Action failed");
        } finally {
            loadingSetter(false);
        }
    };

    if (fetching) {
        return (
            <div className="h-[60vh] flex items-center justify-center">
                <Spin size="large" />
            </div>
        );
    }

    const limitReached = quota && !quota.unlimited && quota.used >= quota.limit;

    return (
        <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
            <PageSOPBanner pageKey="postJob" />
            <VerificationBanner />
            
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-2">
                <div className="flex items-center gap-4">
                    <Button 
                        icon={<ArrowLeftOutlined />} 
                        onClick={() => navigate('/company/jobs')}
                        shape="circle"
                    />
                    <div>
                        <Title level={2} style={{ margin: 0 }}>
                            {editingJobId ? 'Edit Job' : 'Post a New Job'}
                        </Title>
                        <Text type="secondary">
                            {editingJobId ? 'Update your recruitment criteria' : 'Specify the details for your new opening'}
                        </Text>
                    </div>
                </div>
                <Space>
                    <Button 
                        icon={<SaveOutlined />} 
                        onClick={() => form.validateFields().then(v => handleSubmit(v, 'draft'))}
                        loading={draftLoading}
                        disabled={loading || limitReached}
                        size="large"
                    >
                        Save Draft
                    </Button>
                    <Button 
                        type="primary" 
                        icon={<SendOutlined />} 
                        onClick={() => form.validateFields().then(v => handleSubmit(v, 'active'))}
                        loading={loading}
                        disabled={draftLoading || limitReached}
                        style={{ backgroundColor: '#10b981' }}
                        size="large"
                    >
                        Publish Job
                    </Button>
                </Space>
            </div>

            {blockReason && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                    {blockReason}
                </div>
            )}

            {limitReached && (
                <Alert
                    message={`Job posting limit reached (${quota.used}/${quota.limit})`}
                    description={`Your total limit is ${quota.limit} job posting${quota.limit > 1 ? 's' : ''}. Delete an existing job to free up a slot, or upgrade your plan for more.`}
                    type="error"
                    showIcon
                    action={
                        <Link to="/company/subscription">
                            <Button danger size="small">Upgrade Plan</Button>
                        </Link>
                    }
                />
            )}

            <Form
                form={form}
                layout="vertical"
                className="space-y-6"
                style={{ marginTop: '32px' }}
                disabled={limitReached}
                onValuesChange={(changed) => { if (blockReason && ('title' in changed || 'description' in changed)) setBlockReason(''); }}
            >
                <JobQualityPanel form={form} skills={skills} isRangeHidden={isRangeHidden} />
                <Row gutter={[24, 24]}>
                    {/* Left Column: Main Details */}
                    <Col xs={24} lg={16}>
                        <Card 
                            title={<span className="font-semibold flex items-center gap-2"><Briefcase className="text-emerald-500" /> Basic Information</span>} 
                            bordered={false}
                            className="shadow-sm rounded-xl overflow-hidden"
                            headStyle={{ borderBottom: '1px solid #f0f0f0', backgroundColor: '#fafafa' }}
                        >
                            <Row gutter={16}>
                                <Col span={24}>
                                    <Form.Item 
                                        label="Post Job As" 
                                        name="postedAs"
                                        rules={[{ required: true }]}
                                    >
                                        <Select size="large" disabled={!user?.company}>
                                            <Option value="recruiter">My Profile (Recruiter)</Option>
                                            {user?.company && <Option value="company">Company Account</Option>}
                                            {user?.company && <Option value="both">Both (Company & Recruiter)</Option>}
                                        </Select>
                                    </Form.Item>
                                </Col>
                                <Col span={24}>
                                    <Form.Item 
                                        label="Job Title" 
                                        name="title"
                                        rules={[{ required: true, message: 'Please enter a job title' }]}
                                    >
                                        <Input size="large" placeholder="e.g. Senior Software Engineer" />
                                    </Form.Item>
                                </Col>
                                <Col span={24}>
                                    <Form.Item 
                                        label="Full Description" 
                                        name="description"
                                        rules={[{ required: true, message: 'Please enter a description' }]}
                                    >
                                        <TextArea rows={8} placeholder="Outline roles, responsibilities, and benefits..." />
                                    </Form.Item>
                                </Col>
                            </Row>
                        </Card>

                        <Card 
                            title={<span className="font-semibold flex items-center gap-2"><TagsOutlined className="text-emerald-500" /> Requirements & Skills</span>} 
                            bordered={false}
                            className="shadow-sm rounded-xl overflow-hidden"
                            style={{ marginTop: '24px' }}
                            headStyle={{ borderBottom: '1px solid #f0f0f0', backgroundColor: '#fafafa' }}
                        >
                            <Row gutter={16}>
                                <Col xs={12}>
                                    <Form.Item label="Min Experience (Years)" name="minExperience">
                                        <InputNumber min={0} className="w-full" size="large" />
                                    </Form.Item>
                                </Col>
                                <Col xs={12}>
                                    <Form.Item label="Max Experience (Years)" name="maxExperience">
                                        <InputNumber min={0} className="w-full" size="large" />
                                    </Form.Item>
                                </Col>
                                <Col span={24}>
                                    <Form.Item label="Required Skills">
                                        <Space wrap className="mb-2">
                                            {skills.map((skill) => (
                                                <Tag 
                                                    key={skill} 
                                                    closable 
                                                    onClose={() => handleCloseSkill(skill)}
                                                    className="px-3 py-1 text-sm bg-emerald-50 text-emerald-700 border-emerald-200 rounded-md"
                                                    closeIcon={<CloseOutlined className="text-emerald-700" />}
                                                >
                                                    {skill}
                                                </Tag>
                                            ))}
                                        </Space>
                                        <Input
                                            type="text"
                                            size="large"
                                            value={inputValue}
                                            onChange={(e) => setInputValue(e.target.value)}
                                            onPressEnter={(e) => { e.preventDefault(); handleInputConfirm(); }}
                                            placeholder="Type a skill and press Enter"
                                            suffix={<Button type="text" icon={<PlusOutlined />} onClick={handleInputConfirm} />}
                                        />
                                    </Form.Item>
                                </Col>
                            </Row>
                        </Card>

                        <Card 
                            title={<span className="font-semibold flex items-center gap-2"><InfoCircleOutlined className="text-emerald-500" /> Additional Details (Optional)</span>} 
                            bordered={false}
                            className="shadow-sm rounded-xl overflow-hidden"
                            style={{ marginTop: '24px' }}
                            headStyle={{ borderBottom: '1px solid #f0f0f0', backgroundColor: '#fafafa' }}
                        >
                            <Form.List name="additionalDetails">
                                {(fields, { add, remove }) => (
                                    <>
                                        {fields.map(({ key, name, ...restField }) => (
                                            <Space key={key} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                                                <Form.Item
                                                    {...restField}
                                                    name={[name, 'key']}
                                                    rules={[{ required: true, message: 'Missing label' }]}
                                                >
                                                    <Input placeholder="Label (e.g. Shift)" size="large" />
                                                </Form.Item>
                                                <Form.Item
                                                    {...restField}
                                                    name={[name, 'value']}
                                                    rules={[{ required: true, message: 'Missing value' }]}
                                                >
                                                    <Input placeholder="Value (e.g. Night Shift)" size="large" />
                                                </Form.Item>
                                                <Button type="text" danger icon={<CloseOutlined />} onClick={() => remove(name)} />
                                            </Space>
                                        ))}
                                        <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />} size="large">
                                            Add Detail
                                        </Button>
                                    </>
                                )}
                            </Form.List>
                        </Card>
                    </Col>

                    {/* Right Column: Logistics */}
                    <Col xs={24} lg={8}>
                        <Card 
                            title={<span className="font-semibold flex items-center gap-2"><TeamOutlined className="text-emerald-500" /> Logistics</span>} 
                            bordered={false}
                            className="shadow-sm rounded-xl overflow-hidden"
                            headStyle={{ borderBottom: '1px solid #f0f0f0', backgroundColor: '#fafafa' }}
                        >
                            <Form.Item label="Field of work" name="category" extra="Pick the closest field. Candidates browsing that field will see your job.">
                                <Select size="large" allowClear showSearch optionFilterProp="label" placeholder="Choose a field"
                                    options={JOB_CATEGORIES.map((c) => ({ value: c.key, label: c.label }))} />
                            </Form.Item>

                            <Form.Item label="Job Type" name="jobType" rules={[{ required: true }]}>
                                <Select size="large">
                                    <Option value="Full-time">Full-time</Option>
                                    <Option value="Part-time">Part-time</Option>
                                    <Option value="Contract">Contract</Option>
                                    <Option value="Internship">Internship</Option>
                                    <Option value="Freelance">Freelance</Option>
                                </Select>
                            </Form.Item>

                            {watchedJobType === 'Contract' && (
                                <Form.Item label="Contract length (months)" name="contractMonths" extra="Job seekers see this on the job card.">
                                    <InputNumber min={1} max={36} className="w-full" size="large" placeholder="e.g. 6" />
                                </Form.Item>
                            )}
                            {watchedJobType === 'Part-time' && (
                                <Row gutter={16}>
                                    <Col xs={12}>
                                        <Form.Item label="Hours per day" name={['partTime', 'hoursPerDay']}>
                                            <InputNumber min={1} max={8} className="w-full" size="large" placeholder="e.g. 4" />
                                        </Form.Item>
                                    </Col>
                                    <Col xs={12}>
                                        <Form.Item label="When" name={['partTime', 'schedule']}>
                                            <Select size="large" allowClear placeholder="Choose">{PART_TIME_SCHEDULES.map((x) => <Option key={x.key} value={x.key}>{x.label}</Option>)}</Select>
                                        </Form.Item>
                                    </Col>
                                </Row>
                            )}

                            <Form.Item label="Minimum education" name="education" extra="Pick the lowest level that can apply. Many good jobs need no degree.">
                                <Select size="large" allowClear placeholder="Choose">{EDUCATION_LEVELS.map((x) => <Option key={x.key} value={x.key}>{x.label}</Option>)}</Select>
                            </Form.Item>
                            <Form.Item name="freshersWelcome" valuePropName="checked">
                                <Checkbox>Freshers are welcome</Checkbox>
                            </Form.Item>

                            <Form.Item name="walkInEnabled" valuePropName="checked" className="mb-2">
                                <Checkbox>This is a walk-in (candidates can come in person)</Checkbox>
                            </Form.Item>
                            <Form.Item noStyle shouldUpdate={(a, b) => a.walkInEnabled !== b.walkInEnabled}>
                                {({ getFieldValue }) => getFieldValue('walkInEnabled') && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                                        <Form.Item label="Walk-in date" name="walkInDate" rules={[{ required: true, message: 'Choose the walk-in date' }]}>
                                            <Input size="large" type="date" />
                                        </Form.Item>
                                        <Form.Item label="Walk-in venue" name="walkInVenue" rules={[{ required: true, message: 'Enter the venue' }]}>
                                            <Input size="large" maxLength={200} placeholder="Address where candidates should come" />
                                        </Form.Item>
                                    </div>
                                )}
                            </Form.Item>

                            {watchedJobType === 'Internship' && (
                                <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 mb-4">
                                    <p className="font-bold text-slate-800 mb-1">Internship details</p>
                                    <p className="text-xs text-slate-500 mb-2">Verified companies can keep up to 3 internships live free of charge.</p>
                                    <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3" data-testid="internship-free-rule">
                                        Internships on Velaivaaipu must be free for students. Asking for a fee, deposit, kit or training charge is not allowed. Postings that ask for money are removed and the company can be suspended. A paid course or training is not an internship.
                                    </p>
                                    <Form.Item label="Duration (months)" name={['internship', 'durationMonths']} rules={[{ required: true, message: 'Choose 1 to 12 months' }]}>
                                        <Select size="large">{[1, 2, 3, 4, 5, 6, 9, 12].map((m) => <Option key={m} value={m}>{m} {m === 1 ? 'month' : 'months'}</Option>)}</Select>
                                    </Form.Item>
                                    <Form.Item label="Stipend" name={['internship', 'stipendType']} rules={[{ required: true, message: 'Say whether it is paid or unpaid' }]}>
                                        <Select size="large"><Option value="paid">Paid</Option><Option value="unpaid">Unpaid</Option></Select>
                                    </Form.Item>
                                    <Form.Item noStyle shouldUpdate={(a, b) => a.internship?.stipendType !== b.internship?.stipendType}>
                                        {({ getFieldValue }) => getFieldValue(['internship', 'stipendType']) === 'paid' && (
                                            <Form.Item label="Stipend per month (₹)" name={['internship', 'stipendAmount']} rules={[{ required: true, message: 'Enter the monthly stipend' }]}>
                                                <Input size="large" type="number" min={1} />
                                            </Form.Item>
                                        )}
                                    </Form.Item>
                                    <Form.Item label="Where" name={['internship', 'mode']} rules={[{ required: true, message: 'Choose one' }]}>
                                        <Select size="large"><Option value="onsite">On-site</Option><Option value="remote">Remote</Option><Option value="hybrid">Hybrid</Option></Select>
                                    </Form.Item>
                                    <Form.Item name={['internship', 'certificate']} valuePropName="checked" className="mb-1"><Checkbox>Completion certificate given</Checkbox></Form.Item>
                                    <Form.Item name={['internship', 'ppo']} valuePropName="checked" className="mb-0"><Checkbox>Pre-placement job offer possible</Checkbox></Form.Item>
                                </div>
                            )}

                            <Form.Item label="Work Mode" name="workMode" rules={[{ required: true }]}>
                                <Select size="large">
                                    <Option value="On-site">On-site</Option>
                                    <Option value="Remote">Remote</Option>
                                    <Option value="Hybrid">Hybrid</Option>
                                </Select>
                            </Form.Item>

                            <Form.Item label="Location" name="location" extra="The town or city where the person will work. Not just Tamil Nadu or India.">
                                <Input size="large" placeholder="e.g. Puducherry" />
                            </Form.Item>

                            <Form.Item label="Number of Vacancies" name="vacancies">
                                <InputNumber min={1} className="w-full" size="large" />
                            </Form.Item>
                        </Card>

                        <Card 
                            title={<span className="font-semibold flex items-center gap-2"><IndianRupee className="text-emerald-500" size={20} /> Compensation</span>} 
                            bordered={false}
                            className="shadow-sm rounded-xl overflow-hidden"
                            style={{ marginTop: '24px' }}
                            headStyle={{ borderBottom: '1px solid #f0f0f0', backgroundColor: '#fafafa' }}
                        >
                            <Form.Item label="Pay is quoted" name="payUnit">
                                <Select size="large">{PAY_UNITS.map((x) => <Option key={x.key} value={x.key}>{x.label}</Option>)}</Select>
                            </Form.Item>
                            <Row gutter={16}>
                                <Col xs={12}>
                                    <Form.Item label={watchedPayUnit === 'year' ? 'Min Salary (LPA)' : 'Min pay (₹)'} name="minSalary">
                                        <InputNumber min={0} step={watchedPayUnit === 'year' ? 0.1 : 50} className="w-full" size="large" disabled={isRangeHidden} placeholder={watchedPayUnit === 'year' ? 'e.g. 3.5' : watchedPayUnit === 'month' ? 'e.g. 15000' : watchedPayUnit === 'day' ? 'e.g. 600' : 'e.g. 150'} />
                                    </Form.Item>
                                </Col>
                                <Col xs={12}>
                                    <Form.Item label={watchedPayUnit === 'year' ? 'Max Salary (LPA)' : 'Max pay (₹)'} name="maxSalary">
                                        <InputNumber min={0} step={watchedPayUnit === 'year' ? 0.1 : 50} className="w-full" size="large" disabled={isRangeHidden} placeholder={watchedPayUnit === 'year' ? 'e.g. 6.0' : watchedPayUnit === 'month' ? 'e.g. 25000' : watchedPayUnit === 'day' ? 'e.g. 900' : 'e.g. 250'} />
                                    </Form.Item>
                                </Col>
                            </Row>
                            <Form.Item name="isRangeHidden" valuePropName="checked" className="mb-0">
                                <Checkbox onChange={(e) => setIsRangeHidden(e.target.checked)}>
                                    Hide salary range (Show "As per Industry")
                                </Checkbox>
                            </Form.Item>
                        </Card>
                    </Col>
                </Row>
            </Form>
        </div>
    );
};

export default PostJob;
