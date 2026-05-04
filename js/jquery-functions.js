$(document).ready(function () {
  var currentQuestionId = null;
  var questionHistory = [];
  var allQuestions = [];
  var allQuestionsEn = [];
  var questionMap = {};
  var questionMapEn = {};
  var userAnswers = {};
  var faq;
  var faq_en;

  function hideFormBtns() {
    $("#nextQuestion").hide();
    $("#backButton").hide();
  }

  function showQuestionBtns() {
    $("#nextQuestion").show();
    if (questionHistory.length > 0) {
      $("#backButton").show();
    } else {
      $("#backButton").hide();
    }
  }

  function normalizeQuestions(data) {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.questions)) return data.questions;
    return [];
  }

  function buildQuestionMap(questions) {
    var map = {};
    questions.forEach(function (question) {
      map[question.id] = question;
    });
    return map;
  }

  function getQuestionSet() {
    return currentLanguage === "greek" ? allQuestions : allQuestionsEn;
  }

  function getQuestionMap() {
    return currentLanguage === "greek" ? questionMap : questionMapEn;
  }

  function getQuestionById(questionId) {
    return getQuestionMap()[questionId];
  }

  function getQuestionText(question) {
    return question.question_text || question.question || "";
  }

  function getOptionText(option) {
    return typeof option === "string" ? option : option.option_text || "";
  }

  function getOptionById(question, optionId) {
    return question.options.find(function (option, index) {
      var id = typeof option === "string" ? index + 1 : option.id;
      return String(id) === String(optionId);
    });
  }

  function clearStoredAnswers() {
    Object.keys(sessionStorage).forEach(function (key) {
      if (key.indexOf("answer_") === 0) {
        sessionStorage.removeItem(key);
      }
    });
  }

  function resetPrototype() {
    clearStoredAnswers();
    userAnswers = {};
    questionHistory = [];
    currentQuestionId = getQuestionSet().length > 0 ? getQuestionSet()[0].id : null;
    $("#nextQuestion").text(currentLanguage === "greek" ? "Επόμενη ερώτηση" : "Next Question");
    $("#faqContainer").show();
    if (currentQuestionId !== null) {
      loadQuestion(currentQuestionId, true);
      showQuestionBtns();
    }
  }

  function getQuestions() {
    return fetch("question-utils/all-questions.json")
      .then(function (response) { return response.json(); })
      .then(function (data) {
        allQuestions = normalizeQuestions(data);
        questionMap = buildQuestionMap(allQuestions);

        return fetch("question-utils/all-questions-en.json")
          .then(function (response) { return response.json(); })
          .then(function (dataEn) {
            allQuestionsEn = normalizeQuestions(dataEn);
            questionMapEn = buildQuestionMap(allQuestionsEn);
            if (allQuestionsEn.length === 0) {
              allQuestionsEn = allQuestions;
              questionMapEn = questionMap;
            }
            currentQuestionId = allQuestions.length > 0 ? allQuestions[0].id : null;
          })
          .catch(function () {
            allQuestionsEn = allQuestions;
            questionMapEn = questionMap;
          });
      })
      .catch(function (error) {
        console.error("Failed to fetch all-questions.json:", error);
        var errorMessage = document.createElement("div");
        errorMessage.textContent = "Error: Failed to fetch all-questions.json.";
        $(".question-container").html(errorMessage);
        hideFormBtns();
      });
  }

  function getFaq() {
    return fetch("question-utils/faq.json")
      .then(function (response) { return response.json(); })
      .then(function (data) {
        faq = data;
        return fetch("question-utils/faq-en.json")
          .then(function (response) { return response.json(); })
          .then(function (dataEn) { faq_en = dataEn; })
          .catch(function () { faq_en = faq; });
      })
      .catch(function (error) {
        console.error("Failed to fetch faq.json:", error);
        faq = [];
        faq_en = [];
      });
  }

  function loadFaqs() {
    var faqData = currentLanguage === "greek" ? faq : faq_en;
    var faqTitle = currentLanguage === "greek" ? "Συχνές Ερωτήσεις" : "Frequently Asked Questions";
    var faqElement = document.createElement("div");

    faqElement.innerHTML = "<div class='govgr-heading-m language-component' data-component='faq' tabIndex='15'>" + faqTitle + "</div>";

    if (!faqData || faqData.length === 0) {
      $(".faqContainer").html(faqElement);
      return;
    }

    var ft = 16;
    faqData.forEach(function (faqItem) {
      var faqSection = document.createElement("details");
      faqSection.className = "govgr-accordion__section";
      faqSection.tabIndex = ft;
      faqSection.innerHTML =
        "<summary class='govgr-accordion__section-summary'>" +
          "<h2 class='govgr-accordion__section-heading'>" +
            "<span class='govgr-accordion__section-button'>" + faqItem.question + "</span>" +
          "</h2>" +
        "</summary>" +
        "<div class='govgr-accordion__section-content'>" +
          "<p class='govgr-body'>" + convertURLsToLinks(faqItem.answer) + "</p>" +
        "</div>";
      faqElement.appendChild(faqSection);
      ft++;
    });

    $(".faqContainer").html(faqElement);
  }

  function convertURLsToLinks(text) {
    return String(text || "").replace(
      /(https?:\/\/[^\s]+)/g,
      '<a href="$&" target="_blank" rel="noreferrer noopener">$&</a>'
    );
  }

  function loadQuestion(questionId, noError) {
    var question = getQuestionById(questionId);
    if (!question) {
      submitForm();
      return;
    }

    currentQuestionId = questionId;
    showQuestionBtns();
    $("#nextQuestion").text(currentLanguage === "greek" ? "Συνέχεια" : "Continue");

    var questionElement = document.createElement("div");
    var selectedAnswer = userAnswers[questionId] ? userAnswers[questionId].optionId : sessionStorage.getItem("answer_" + questionId);
    var optionHtml = question.options
      .map(function (option, index) {
        var optionId = typeof option === "string" ? index + 1 : option.id;
        var optionText = getOptionText(option);
        var checked = String(selectedAnswer) === String(optionId) ? "checked" : "";
        return "<div class='govgr-radios__item'>" +
          "<label class='govgr-label govgr-radios__label'>" +
            optionText +
            "<input class='govgr-radios__input' type='radio' name='question-option' value='" + optionId + "' " + checked + " />" +
          "</label>" +
        "</div>";
      })
      .join("");

    if (noError) {
      questionElement.innerHTML =
        "<div class='govgr-field'>" +
          "<fieldset class='govgr-fieldset' aria-describedby='radio-country'>" +
            "<legend role='heading' aria-level='1' class='govgr-fieldset__legend govgr-heading-l'>" + getQuestionText(question) + "</legend>" +
            "<div class='govgr-radios' id='radios-" + questionId + "'>" + optionHtml + "</div>" +
          "</fieldset>" +
        "</div>";
    } else {
      var chooseAnswer = currentLanguage === "greek" ? "Επιλέξτε την απάντησή σας" : "Choose your answer";
      var oneAnswer = currentLanguage === "greek" ? "Μπορείτε να επιλέξετε μόνο μία επιλογή." : "You can choose only one option.";
      var errorAn = currentLanguage === "greek" ? "Λάθος:" : "Error:";
      var choose = currentLanguage === "greek" ? "Πρέπει να επιλέξετε μια απάντηση" : "You must choose one option";
      questionElement.innerHTML =
        "<div class='govgr-field govgr-field__error'>" +
          "<legend role='heading' aria-level='1' class='govgr-fieldset__legend govgr-heading-l'>" + getQuestionText(question) + "</legend>" +
          "<fieldset class='govgr-fieldset' aria-describedby='radio-error'>" +
            "<legend class='govgr-fieldset__legend govgr-heading-m'>" + chooseAnswer + "</legend>" +
            "<p class='govgr-hint'>" + oneAnswer + "</p>" +
            "<div class='govgr-radios' id='radios-" + questionId + "'>" +
              "<p class='govgr-error-message'><span class='govgr-visually-hidden'>" + errorAn + "</span> " + choose + "</p>" +
              optionHtml +
            "</div>" +
          "</fieldset>" +
        "</div>";
    }

    $(".question-container").html(questionElement);
  }

  function createRestartButton() {
    return "<br /><button class='govgr-btn govgr-btn-secondary' id='restartBtn' type='button'>" +
      (currentLanguage === "greek" ? "Επανεκκίνηση" : "Restart") +
    "</button>";
  }

  function skipToEnd(message) {
    var title = currentLanguage === "greek" ? "Δεν μπορείτε να συνεχίσετε την αίτηση." : "You cannot continue the application.";
    var html = "<div class='govgr-error-summary'><h1 class='govgr-heading-m'>" + title + "</h1><p>" + (message || "") + "</p></div>" + createRestartButton();
    $(".question-container").html(html);
    hideFormBtns();
    $("#faqContainer").hide();
  }


  function pruneAnswersToCurrentPath() {
    var keep = {};
    questionHistory.concat([currentQuestionId]).forEach(function (questionId) {
      keep[String(questionId)] = true;
    });
    Object.keys(userAnswers).forEach(function (questionId) {
      if (!keep[String(questionId)]) {
        delete userAnswers[questionId];
        sessionStorage.removeItem("answer_" + questionId);
      }
    });
  }

  function collectSelectedEvidences() {
    var evidenceMap = {};
    Object.keys(userAnswers).forEach(function (questionId) {
      var answer = userAnswers[questionId];
      var question = getQuestionById(questionId);
      var selectedOption = question && answer ? getOptionById(question, answer.optionId) : null;
      if (selectedOption && Array.isArray(selectedOption.evidences)) {
        selectedOption.evidences.forEach(function (evidence) {
          var key = String(evidence.id || "") + "|" + String(evidence.required_evidence || "");
          evidenceMap[key] = evidence.required_evidence;
        });
      }
    });
    return Object.keys(evidenceMap).map(function (key) { return evidenceMap[key]; });
  }

  function submitForm() {
    var evidenceItems = collectSelectedEvidences();
    var titleText = currentLanguage === "greek" ? "Είστε δικαιούχος!" : "You are eligible!";
    var introText = currentLanguage === "greek"
      ? "Με βάση τις απαντήσεις σας, παρακάτω εμφανίζονται τα δικαιολογητικά που προκύπτουν από το ερωτηματολόγιο."
      : "Based on your answers, the documents produced by the questionnaire are listed below.";
    var evidenceTitle = currentLanguage === "greek" ? "Δικαιολογητικά" : "Required documents";
    var emptyText = currentLanguage === "greek"
      ? "Δεν προέκυψαν πρόσθετα δικαιολογητικά από τις επιλογές σας."
      : "No additional documents were produced by your selections.";

    var html = "<div id='resultWrapper'><h1 class='answer'>" + titleText + "</h1><p class='govgr-body'>" + introText + "</p>";
    html += "<br /><h5 class='answer'>" + evidenceTitle + ":</h5><br />";

    if (evidenceItems.length > 0) {
      html += "<ol id='evidences'>";
      evidenceItems.forEach(function (item) {
        html += "<li>" + item + "</li>";
      });
      html += "</ol>";
    } else {
      html += "<p class='govgr-body'>" + emptyText + "</p>";
    }

    html += createRestartButton() + "</div>";
    $(".question-container").html(html);
    hideFormBtns();
    $("#faqContainer").hide();
  }

  $("#startBtn").click(function () {
    $("#intro").html("");
    $("#languageBtn").hide();
    $("#questions-btns").show();
    resetPrototype();
  });

  $("#nextQuestion").click(function () {
    if (!$('.govgr-radios__input').is(':checked')) {
      loadQuestion(currentQuestionId, false);
      return;
    }

    pruneAnswersToCurrentPath();
    var question = getQuestionById(currentQuestionId);
    var selectedOptionId = $('input[name="question-option"]:checked').val();
    var selectedOption = getOptionById(question, selectedOptionId);

    userAnswers[currentQuestionId] = {
      optionId: selectedOptionId,
      option: selectedOption
    };
    sessionStorage.setItem("answer_" + currentQuestionId, selectedOptionId);

    if (selectedOption && selectedOption.terminate === true) {
      skipToEnd(selectedOption.termination_reason || "");
      return;
    }

    var nextStep = selectedOption && Object.prototype.hasOwnProperty.call(selectedOption, "next_step") ? selectedOption.next_step : null;
    if (nextStep === null || nextStep === undefined || nextStep === "") {
      submitForm();
      return;
    }

    questionHistory.push(currentQuestionId);
    loadQuestion(nextStep, true);
  });

  $("#backButton").click(function (event) {
    event.preventDefault();
    if (questionHistory.length > 0) {
      var previousQuestionId = questionHistory.pop();
      loadQuestion(previousQuestionId, true);
    }
  });

  $(document).on("click", "#restartBtn", function () {
    resetPrototype();
    $("#faqContainer").show();
  });

  $("#languageBtn").click(function () {
    toggleLanguage();
    loadFaqs();
    if (currentQuestionId !== null) {
      loadQuestion(currentQuestionId, true);
    }
  });

  $("#questions-btns").hide();

  getQuestions().then(function () {
    getFaq().then(function () {
      loadFaqs();
      $("#faqContainer").show();
      if (currentQuestionId !== null) {
        loadQuestion(currentQuestionId, true);
      }
    });
  });
});
