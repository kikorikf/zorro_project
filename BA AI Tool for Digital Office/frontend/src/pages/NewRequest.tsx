import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { submissionsApi } from '../api/submissions';
import { Submission } from '../types';
import { ChevronRight, ChevronLeft, CheckCircle, XCircle } from 'lucide-react';

type FormData = Omit<Submission, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'aiResult' | 'aiGaps' | 'jiraKey' | 'jiraAssignee' | 'zorroInstanceId'>;

const DEPARTMENTS = [
  { value: 'contact_center', label: 'Контакт-центр' },
  { value: 'retail_sales', label: 'Розничные продажи' },
  { value: 'online_sales', label: 'Онлайн-продажи' },
  { value: 'tech', label: 'Технический блок' },
  { value: 'other', label: 'Другое' },
];

const AFFECTED = [
  { value: 'subscribers', label: 'Абоненты (на сайте / в приложении)' },
  { value: 'contact_center_operators', label: 'Операторы Контакт-центра' },
  { value: 'branch_managers', label: 'Менеджеры в отделениях' },
  { value: 'installers', label: 'Монтажники / Инсталляторы' },
  { value: 'other', label: 'Другое' },
];

function ScaleField({ label, name, register }: { label: string; name: any; register: any }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-400 w-24">Минимально</span>
        {[1,2,3,4,5,6,7].map(n => (
          <label key={n} className="flex flex-col items-center gap-1 cursor-pointer">
            <input type="radio" value={n} {...register(name, { valueAsNumber: true, required: true })} className="accent-blue-600" />
            <span className="text-xs text-gray-500">{n}</span>
          </label>
        ))}
        <span className="text-xs text-gray-400 w-24 text-right">Максимально</span>
      </div>
    </div>
  );
}

export function NewRequest() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [aiResult, setAiResult] = useState<{ result: string; gaps: string[] } | null>(null);
  const [saving, setSaving] = useState(false);

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormData>({
    defaultValues: { affectedParties: [] },
  });

  const steps = [
    { title: 'Общая информация', section: 1 },
    { title: 'Суть проблемы', section: 2 },
    { title: 'Ожидаемое решение', section: 3 },
    { title: 'Ценность и приоритет', section: 4 },
    { title: 'Проверка AI', section: 5 },
  ];

  const saveProgress = async (data: Partial<FormData>) => {
    setSaving(true);
    try {
      if (submissionId) {
        await submissionsApi.update(submissionId, data);
      } else {
        const s = await submissionsApi.create(data);
        setSubmissionId(s.id);
      }
    } finally {
      setSaving(false);
    }
  };

  const onNextStep = handleSubmit(async (data) => {
    await saveProgress(data);
    if (step < 3) {
      setStep(s => s + 1);
    } else {
      setStep(4);
    }
  });

  const handleValidate = async () => {
    if (!submissionId) return;
    setValidating(true);
    try {
      await submissionsApi.validate(submissionId);
      // Poll for result
      for (let i = 0; i < 20; i++) {
        await new Promise(r => setTimeout(r, 1500));
        const s = await submissionsApi.get(submissionId);
        if (s.aiResult) {
          setAiResult({ result: s.aiResult, gaps: s.aiGaps ?? [] });
          break;
        }
      }
    } finally {
      setValidating(false);
    }
  };

  const handleSubmitFinal = async () => {
    navigate('/');
  };

  const inputClass = "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";
  const textareaClass = `${inputClass} min-h-[120px] resize-y`;
  const labelClass = "block text-sm font-medium text-gray-700 mb-1";
  const requiredMark = <span className="text-red-500 ml-0.5">*</span>;

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-4">
          {steps.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium
                ${i < step ? 'bg-green-500 text-white' : i === step ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-500'}`}>
                {i < step ? '✓' : i + 1}
              </div>
              {i < steps.length - 1 && <div className={`h-0.5 w-8 ${i < step ? 'bg-green-400' : 'bg-gray-200'}`} />}
            </div>
          ))}
        </div>
        <h1 className="text-xl font-bold text-gray-900">{steps[step].title}</h1>
        <p className="text-sm text-gray-500">Раздел {step + 1} из {steps.length}</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Ваше ФИО{requiredMark}</label>
              <input {...register('authorName', { required: true })} className={inputClass} placeholder="Иванов Иван Иванович" />
            </div>
            <div>
              <label className={labelClass}>Ваше подразделение{requiredMark}</label>
              <select {...register('department', { required: true })} className={inputClass}>
                <option value="">Выберите...</option>
                {DEPARTMENTS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Контакт для связи (Telegram / Телефон){requiredMark}</label>
              <input {...register('contact', { required: true })} className={inputClass} placeholder="@username или +7..." />
            </div>
            <div>
              <label className={labelClass}>Полное название задачи{requiredMark}</label>
              <input {...register('title', { required: true, minLength: 5 })} className={inputClass} placeholder="Как вы планируете наименовать её в служебной записке" />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Опишите проблему или вашу идею максимально просто{requiredMark}</label>
              <p className="text-xs text-gray-400 mb-2">Пример: «Клиенты жалуются, что...», «Операторы тратят 5 минут на...»</p>
              <textarea {...register('problemDescription', { required: true, minLength: 100 })} className={textareaClass} placeholder="Минимум 100 символов..." />
              {errors.problemDescription && <p className="text-xs text-red-500 mt-1">Минимум 100 символов</p>}
            </div>
            <div>
              <label className={labelClass}>Кого именно это касается?{requiredMark}</label>
              <div className="space-y-2 mt-1">
                {AFFECTED.map(a => (
                  <label key={a.value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      value={a.value}
                      onChange={e => {
                        const current = watch('affectedParties') || [];
                        if (e.target.checked) setValue('affectedParties', [...current, a.value as any]);
                        else setValue('affectedParties', current.filter((v: string) => v !== a.value));
                      }}
                      className="accent-blue-600"
                    />
                    <span className="text-sm text-gray-700">{a.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Как это должно работать в идеале?{requiredMark}</label>
              <p className="text-xs text-gray-400 mb-2">Например: «Я хочу, чтобы по нажатию одной кнопки у абонента менялся тариф...»</p>
              <textarea {...register('desiredSolution', { required: true, minLength: 50 })} className={textareaClass} />
            </div>
            <div>
              <label className={labelClass}>Есть ли жёсткие правила, которые система должна соблюдать?{requiredMark}</label>
              <p className="text-xs text-gray-400 mb-2">Например: «Скидку могут получить только пенсионеры», «Нужно согласие руководителя»</p>
              <textarea {...register('businessRules', { required: true })} className={textareaClass} />
            </div>
            <div>
              <label className={labelClass}>User Story — одной фразой{requiredMark}</label>
              <textarea {...register('userStory', { required: true })} className={`${inputClass} min-h-[80px]`} placeholder="Я, как [роль], хочу [действие], чтобы [результат]" />
            </div>
            <div>
              <label className={labelClass}>Ваша User Story по формуле{requiredMark}</label>
              <p className="text-xs text-gray-400 mb-2">«Я, как [Роль], хочу [Действие], чтобы [Результат]»</p>
              <textarea {...register('userStoryFormula', { required: true })} className={`${inputClass} min-h-[80px]`} placeholder="Я, как оператор КЦ, хочу видеть статус заявки на одном экране, чтобы..." />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <label className={labelClass}>Какую ценность принесёт эта доработка компании?{requiredMark}</label>
              <textarea {...register('businessValue', { required: true })} className={textareaClass} placeholder="Мы сократим нагрузку на КЦ на 10%..." />
            </div>
            <ScaleField label="Оцените бизнес-ценность (BV) *" name="bvScore" register={register} />
            <div>
              <label className={labelClass}>Почему нужно сделать именно сейчас?{requiredMark}</label>
              <textarea {...register('urgencyReason', { required: true })} className={textareaClass} placeholder="С 1 сентября стартует промо-кампания..." />
            </div>
            <ScaleField label="Оцените критичность времени (CT) *" name="ctScore" register={register} />
            <div>
              <label className={labelClass}>Какие риски закроем или возможности откроем?{requiredMark}</label>
              <textarea {...register('riskOpportunity', { required: true })} className={textareaClass} placeholder="Снизим риск сбоев биллинга..." />
            </div>
            <ScaleField label="Оцените снижение рисков / открытие возможностей (RR) *" name="rrScore" register={register} />
            <div>
              <label className={labelClass}>Обоснуйте оценки цифрами и расчётами{requiredMark}</label>
              <textarea {...register('justification', { required: true, minLength: 30 })} className={textareaClass} placeholder="Оператор тратит 3 мин. В день 500 операций. Экономим 25 ч/день = X тенге..." />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            {!aiResult && (
              <>
                <p className="text-sm text-gray-600">Нажмите «Проверить», чтобы AI проверил полноту заявки. При успехе заявка будет автоматически отправлена в Jira.</p>
                <button
                  onClick={handleValidate}
                  disabled={validating || !submissionId}
                  className="w-full bg-blue-600 text-white rounded-lg py-2.5 font-medium hover:bg-blue-700 disabled:opacity-50"
                >
                  {validating ? 'Проверяем...' : 'Проверить заявку'}
                </button>
              </>
            )}

            {aiResult && aiResult.result === 'PASS' && (
              <div className="text-center space-y-4">
                <CheckCircle size={48} className="mx-auto text-green-500" />
                <h2 className="text-lg font-semibold text-green-700">Заявка прошла проверку!</h2>
                <p className="text-sm text-gray-600">Jira-карточка создаётся автоматически. Вы можете отследить статус на дашборде.</p>
                <button onClick={handleSubmitFinal} className="bg-green-600 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-green-700">
                  На дашборд
                </button>
              </div>
            )}

            {aiResult && aiResult.result === 'FAIL' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-red-600">
                  <XCircle size={24} />
                  <h2 className="font-semibold">Заявка не прошла проверку</h2>
                </div>
                <p className="text-sm text-gray-600">Необходимо исправить следующие пункты:</p>
                <ul className="space-y-1.5">
                  {aiResult.gaps.map((g, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">
                      <span className="mt-0.5 flex-shrink-0">•</span>{g}
                    </li>
                  ))}
                </ul>
                <button onClick={() => { setAiResult(null); setStep(0); }} className="text-sm text-blue-600 underline">
                  Вернуться к редактированию
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {step < 4 && (
        <div className="flex justify-between mt-4">
          <button
            onClick={() => setStep(s => Math.max(0, s - 1))}
            disabled={step === 0}
            className="flex items-center gap-1 px-4 py-2 text-sm text-gray-600 hover:text-gray-900 disabled:opacity-30"
          >
            <ChevronLeft size={16} /> Назад
          </button>
          <button
            onClick={onNextStep}
            disabled={saving}
            className="flex items-center gap-1 bg-blue-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Сохранение...' : step < 3 ? 'Далее' : 'К проверке'}
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
