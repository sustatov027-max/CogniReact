import React, { useContext, useEffect, useRef, useState } from 'react';
import './Settings.css';
import { Context } from '../..';
import { ReactComponent as CloseSvg } from './img/close.svg';
import { useNavigate } from 'react-router-dom';
import bannerPlaceholder from './img/banner-placeholder.png';

function Settings() {


  const {store} = useContext(Context);

  const navigate = useNavigate();

  const [userName, setUserName] = useState(null);
  const [userSurname, setUserSurname] = useState(null);
  const [userDescription, setUserDescription] = useState(null);
  const [userAvatarImage, setUserAvatarImage] = useState(null);
  const [userBannerImage, setUserBannerImage] = useState(null);
  const [userTypeMBTI, setUserTypeMBTI] = useState(null);

  const [space, setSpace] = useState(" ");

  const [editNameStatus, setEditNameStatus] = useState("Изменить");
  const [editDescStatus, setEditDescStatus] = useState("Изменить");

  const [userOldPassword, setUserOldPassword] = useState("");
  const [userNewPassword, setUserNewPassword] = useState("");
  const [saveError, setSaveError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [isLoading, setIsLoading] = useState(true);

  const [isModalShow, setIsModalShow] = useState(false);
  const [imageSpec, setImageSpec] = useState(null);

  const [newImage, setNewImage] = useState([]);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const inputRef = useRef();

  const setNewName = (e) => {
      if (e.indexOf(' ') !== -1) {
          setSpace(" ");
          setUserName(e.substring(0, e.indexOf(' ')));
          setUserSurname(e.substring(e.indexOf(' ') + 1));
      } else {
          setSpace("");
          setUserName(e);
          setUserSurname("");
      }
  }

  const setNewDesc = (e) => {
    setUserDescription(e);
  }

  const setStatusName = () => {
    if(editNameStatus == 'Сохранить') {
      // проверку сюда добавить
      updateUserName(userName, userSurname);
    } else {
      setEditNameStatus('Сохранить');
    }
  }

  const setStatusDesc = () => {
    if(editDescStatus == 'Сохранить') {
      updateUserDesc(userDescription);
    } else {
      setEditDescStatus('Сохранить');
    }
  }

  const showModel = (value) => {
    if (value == 1) {
      setImageSpec(value);
    } else {
      setImageSpec(value);
    }
    setIsModalShow(true);
  }

  const hideModel = () => {
    setIsModalShow(false);
  }

  const getSaveError = (error, fallback) => {
      const data = error.response?.data;
      const status = error.response?.status;
      const serverMessage = typeof data === "string" ? data : data?.message;
      const message = typeof serverMessage === "string" ? serverMessage.trim() : "";

      if (status === 401) {
          return "Сессия истекла. Войдите снова, чтобы сохранить изменения.";
      }

      if (message === "Old password is invalid") {
          return "Неверный старый пароль.";
      }

      if (status >= 400 && status < 500 && message) {
          return message;
      }

      return fallback;
  };

  const updateUserName = async (userName, userSurname) => {
      setSaveError("");

      try {
          const saved = await store.updateUserName(userName, userSurname);
          if (saved) window.location.reload();
      } catch (error) {
          setSaveError(getSaveError(error, "Не удалось сохранить имя и фамилию."));
      }
  };

  const updateUserDesc = async (userDesc) => {
      setSaveError("");

      try {
          const saved = await store.updateUserDesc(userDesc);
          if (saved) window.location.reload();
      } catch (error) {
          setSaveError(getSaveError(error, "Не удалось сохранить описание."));
      }
  };

  const updatePassword = async () => {
      setPasswordError("");

      try {
          const saved = await store.updatePassword(userOldPassword, userNewPassword);
          if (saved) window.location.reload();
      } catch (error) {
          setPasswordError(getSaveError(error, "Не удалось изменить пароль."));
      }
  };

  const onUpdateImageAvatar = async (Image) => {
    var response = await store.updateImageAvatar(Image);
    if(response) {
      hideModel();
      window.location.reload();
    }
  };

  const onRemoveImageAvatar = async () => {
    if (!window.confirm('Вы действительно хотите удалить аватар?')) {
        return;
    }

    setIsUploading(true);

    try {
        await store.removeImageAvatar();

        setUserAvatarImage(null);
        setNewImage([]);
        hideModel();

        alert('Аватар удалён. Установлен стандартный автар.');
    } catch (error) {
        console.error('Ошибка удаления аватара:', error);

        if (error.response) {
            alert('Не удалось удалить аватар. Попробуйте ещё раз.');
        } else {
            alert('Не удалось связаться с сервером. Проверьте подключение.');
        }
    } finally {
        setIsUploading(false);
    }
  };

  const onUpdateImageBanner = async (Image) => {
    setIsUploading(true);
    setUploadProgress(0);

    try {
        const bannerUrl = await store.updateImageBanner(
            Image,
            (progress) => setUploadProgress(progress)
        );

        if (!bannerUrl || typeof bannerUrl !== 'string') {
            throw new Error('Сервер не вернул ссылку на баннер.');
        }

        setUserBannerImage(bannerUrl);

        setNewImage([]);
        hideModel();

        alert('Обложка успешно обновлена!');
    } catch (error) {
        console.error('Ошибка загрузки обложки:', error);

        const serverMessage =
            error.response?.data?.message ||
            (typeof error.response?.data === 'string'
                ? error.response.data
                : null);

        if (error.response) {
            alert(serverMessage || 'Не удалось загрузить обложку. Проверьте файл и попробуйте снова.');
        } else if (error.request) {
            alert('Не удалось связаться с сервером. Проверьте подключение к интернету.');
        } else {
            alert(error.message || 'Произошла ошибка при загрузке обложки.');
        }
    } finally {
        setIsUploading(false);
        setUploadProgress(0);
    }
};

  const onRemoveImageBanner = async () => {
    if (!window.confirm('Вы действительно хотите удалить обложку?')) {
        return;
    }

    setIsUploading(true);

    try {
        await store.removeImageBanner();

        setUserBannerImage(null);
        setNewImage([]);
        hideModel();

        alert('Обложка удалена. Установлена стандартная тема.');
    } catch (error) {
        console.error('Ошибка удаления обложки:', error);

        if (error.response) {
            alert('Не удалось удалить обложку. Попробуйте ещё раз.');
        } else {
            alert('Не удалось связаться с сервером. Проверьте подключение.');
        }
    } finally {
        setIsUploading(false);
    }
};

  const handleImageChange = (e) => {
    const file = e.target.files[0];

    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const maxSize = 10 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
        alert('Допустимые форматы изображения: JPEG, PNG, WEBP.');
        e.target.value = '';
        return;
    }

    if (file.size > maxSize) {
        alert('Размер изображения не должен превышать 10 МБ.');
        e.target.value = '';
        return;
    }

    setNewImage([file]);
    e.target.value = '';
};

  const onSubmitImage = (e) => {
    e.preventDefault();
    if (isUploading) return;
    if (imageSpec == 1 && newImage.length > 0) {
      onUpdateImageAvatar(newImage);
      setImageSpec(0);
    }
    else if (imageSpec == 2 && newImage.length > 0) {
      onUpdateImageBanner(newImage);
    }
    else {
      alert('Сначала выберите изображение');
    }
};

  const openTest = (e) => {
    localStorage.setItem('onTestAgain', true);
    localStorage.setItem('onTest', true);
    navigate('/test');
  }

  useEffect(() => {

    const fetchUserData = async () => {
      setIsLoading(true);
      const userId = localStorage.userId; 
      

      try {
        const userInfo = await store.userInfo(userId);
        setUserName(userInfo.name);
        setUserSurname(userInfo.surname);
        if(userInfo.description == null) {
          setUserDescription('');
        } else {
          setUserDescription(userInfo.description);
        }
        setUserAvatarImage(userInfo.activeAvatar);
        setUserBannerImage(userInfo.bannerImage);
        setUserTypeMBTI(userInfo.typeMbti);
      } catch (error) {
          console.error("Failed to fetch user data:", error);
      } finally {
          setIsLoading(false);
      }
    };

    fetchUserData();
    
  }, [])

  if (isLoading) {
    return <></>;
}

  return (
    <div className='settings__wrapper'>
      {isModalShow && 
        <div className='modal--bg'>
        <form onSubmit={onSubmitImage} className='profile__modal modal'>
          <div className='modal__header'>
            <h2 className='modal__heading'>Изменить изображение</h2>
            <button onClick={hideModel} type="button" className='modal__button--close' disabled={isUploading}><CloseSvg className='modal__icon'/></button>
          </div>
          <div className='modal__photos'>
            <label className='modal__photo'>
              Загрузить изображение
              <input onChange={handleImageChange} ref={inputRef} type="file" accept="image/jpeg, image/png, image/webp" className='modal__input--image' disabled={isUploading} />
              {newImage.length > 0 && <span className='modal__photo-selected'>Выбрано: {newImage[0].name}</span>}
            </label>
          </div>
          {imageSpec == 2 && isUploading && (
            <div className="settings__upload">
                <div className="settings__upload-info">
                    <span>Загрузка обложки...</span>
                    <span>{uploadProgress}%</span>
                </div>

                <div className="settings__upload-track">
                    <div
                        className="settings__upload-progress"
                        style={{ width: `${uploadProgress}%` }}
                    />
                </div>
            </div>
        )}

        <button
            type="submit"
            className="modal__button"
            disabled={isUploading}
        >
            {isUploading ? 'Загрузка...' : 'Сохранить изображение'}
        </button>
        {imageSpec === 1 && (
              <button type="button" className="modal__button" onClick={onRemoveImageAvatar} disabled={isUploading}>
                  Удалить аватар
              </button>
        )}
        {imageSpec === 2 && (
              <button type="button" className="modal__button" onClick={onRemoveImageBanner} disabled={isUploading}>
                  Удалить обложку
              </button>
        )}
        </form>
        </div>
      }
      <form className="settings__main" autoComplete="off">
        <section className="settings__bg">
          <img
            className="settings__bg--img"
            src={userBannerImage || bannerPlaceholder}
            draggable={false}
          
            onError={(e) => {
              e.currentTarget.onerror = null; 
              e.currentTarget.src = bannerPlaceholder;
            }}
            alt=""
          />
          <span className="settings__bg--text">COGNI</span>
          <span className="settings__bg-edit" onClick={(e) => showModel(2)}>Изменить обложку</span>
        </section>
        <div className="settings__profile">
          <section className="settings__human human">
            <div className="human__left">
              <span className="human__avatar-border"><img onClick={(e) => showModel(1)} src={userAvatarImage} alt=" " className="human__avatar"/><span className="human__avatar-edit">+</span></span>
              <span className="human__mbti"></span>
            </div>
            <div className="human__right">
              <h1 className='human__name'><input className="human__name-input" onChange={(e) => setNewName(e.target.value)} id="human-name-edit" value={userName + space + userSurname }></input><label onClick={setStatusName} htmlFor="human-name-edit" className='human__name-edit'>{editNameStatus}</label></h1>
              <p className='human__description'><span className='human__description-text'><textarea autoComplete="none" className="human__description-input" onChange={(e) => setNewDesc(e.target.value)} id="human-desc-edit" value={userDescription}></textarea></span><label onClick={setStatusDesc} htmlFor="human-desc-edit" className='human__description-edit'>{editDescStatus}</label></p>
            </div>
          </section>
        {saveError && <p className="settings__profile-error" role="alert">{saveError}</p>}
        </div>
        <section className='settings__info'>
          <div className="settings__type">
            <h2 className="settings__type-heading">Изменить тип личности</h2>
            <div>
            <p className="settings__type-mbti">
              <span className="mbti-letter">{userTypeMBTI[0]}</span>
              <span className="mbti-letter">{userTypeMBTI[1]}</span>
              <span className="mbti-letter">{userTypeMBTI[2]}</span>
              <span className="mbti-letter">{userTypeMBTI[3]}</span>
            </p>
            <button className="settings__type-button" onClick={(e) => openTest()}>Пройти тест заново</button>
            </div>
          </div>
          <div className="settings__password">
            <h2 className="settings__password-heading">Изменить пароль</h2>
            <div className="settings__password-edit">
              <input className="settings__password-input" type="password" placeholder="Старый пароль" value={userOldPassword} onChange={(e) => setUserOldPassword(e.target.value)}></input>
              <input className="settings__password-input" type="password" placeholder="Новый пароль" value={userNewPassword} onChange={(e) => setUserNewPassword(e.target.value)}></input>
              {passwordError && <p className="settings__password-error" role="alert">{passwordError}</p>}
            </div>
          </div>
          <button className="settings__save-button" onClick={updatePassword} type="button">Сохранить пароль</button>
        </section>
      </form>
    </div>
  );
};

export default Settings;

